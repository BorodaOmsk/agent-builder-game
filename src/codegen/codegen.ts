/**
 * Генерация кода из графа: TypeScript/JS и Python поверх игрового API.
 * Структурная генерация: цепочки → вызовы, маршрутизатор/gate/guardrail → if/else,
 * fan-out со слиянием → список результатов + vote/concat/board, циклы gate/evaluator → циклы.
 */
import type { Lang } from '../core/types';
import { CATALOG } from '../engine/catalog';
import { agentCfgOf, criteriaOf, nodeName, routesOf, teamOf } from '../engine/interpreter';
import { isAttachEdge, type GEdge, type GNode, type Graph } from '../engine/types';

export type CodeLang = 'js' | 'python';

interface Ctx {
  graph: Graph;
  lang: CodeLang;
  ui: Lang;
  nodes: Map<string, GNode>;
  flow: GEdge[];
  counter: number;
  /** узел-голова цикла → узел (gate/evaluator), который возвращается к нему по fail */
  loops: Map<string, GNode>;
}

function q(s: string): string {
  return JSON.stringify(s);
}

/** JSON-значение → литерал Python. */
export function pyLiteral(v: unknown, indent = ''): string {
  if (v === null || v === undefined) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map((x) => pyLiteral(x, indent)).join(', ')}]`;
  const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
  return `{${entries.map(([k, x]) => `${JSON.stringify(k)}: ${pyLiteral(x, indent)}`).join(', ')}}`;
}

/** Убирает пустые поля (рекурсивно) — чтобы сгенерированный код был короче. */
function clean<T extends Record<string, any>>(o: T): T {
  const deep = (v: any): any =>
    Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? clean(v) : v;
  return Object.fromEntries(
    Object.entries(o)
      .filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length))
      .map(([k, v]) => [k, deep(v)]),
  ) as T;
}

function outs(ctx: Ctx, id: string, handle = 'out'): GNode[] {
  return ctx.flow.filter((e) => e.source === id && (e.sourceHandle || 'out') === handle).map((e) => ctx.nodes.get(e.target)!);
}

function fresh(ctx: Ctx, base: string): string {
  ctx.counter++;
  return `${base}${ctx.counter}`;
}

const COMMENT = (ctx: Ctx) => (ctx.lang === 'js' ? '//' : '#');

function assign(ctx: Ctx, v: string, expr: string): string {
  return ctx.lang === 'js' ? `const ${v} = ${expr};` : `${v} = ${expr}`;
}

function ret(ctx: Ctx, v: string): string {
  return ctx.lang === 'js' ? `return ${v};` : `return ${v}`;
}

function indentLines(lines: string[], by = 1): string[] {
  const pad = '  '.repeat(by);
  return lines.flatMap((l) => l.split('\n')).map((l) => (l ? pad + l : l));
}

/** JSON для JS: короткий — в одну строку, длинный — с отступами. */
function jsJson(v: unknown): string {
  const one = JSON.stringify(v);
  return one.length <= 90 ? one : JSON.stringify(v, null, 2);
}

/** Выражение одношагового узла (без ветвлений). */
function callExpr(ctx: Ctx, n: GNode, v: string): string {
  const d = n.data;
  const js = ctx.lang === 'js';
  switch (n.type) {
    case 'llm': {
      const cfg = clean({ system: d.system, prompt: d.prompt ?? '{{input}}', temperature: Number(d.temperature ?? 0) || undefined, model: d.model !== 'large' ? d.model : undefined });
      if (js) return `llm({ ${Object.entries(cfg).map(([k, x]) => `${k}: ${JSON.stringify(x)}`).join(', ')}, input: ${v} })`;
      const args = [`${q(cfg.prompt as string)}`, `input=${v}`, ...Object.entries(cfg).filter(([k]) => k !== 'prompt').map(([k, x]) => `${k}=${pyLiteral(x)}`)];
      return `llm(${args.join(', ')})`;
    }
    case 'tool':
      return `tool(${q(String(d.tool))}, ${v})`;
    case 'retriever':
      if (d.mode === 'semantic') return ctx.lang === 'js' ? `retrieve(${v}, ${Number(d.k ?? 1)}, 'semantic')` : `retrieve(${v}, ${Number(d.k ?? 1)}, mode="semantic")`;
      return `retrieve(${v}, ${Number(d.k ?? 1)})`;
    case 'agent': {
      const cfg = clean(agentCfgOf(ctx.graph, n) as Record<string, any>);
      if (js) return `agent(${v}, ${jsJson(cfg)})`;
      return `agent(${v}, ${Object.entries(cfg).map(([k, x]) => `${k}=${pyLiteral(x)}`).join(', ')})`;
    }
    case 'orchestrator':
    case 'supervisor': {
      const fn = n.type === 'orchestrator' ? 'orchestrate' : 'supervise';
      const workers = teamOf(ctx.graph, n).map((w) => clean(w as Record<string, any>));
      const model = d.model && d.model !== 'large' ? d.model : undefined;
      if (js) return `${fn}(${v}, ${jsJson(clean({ workers, model }))})`;
      return `${fn}(${v}, ${pyLiteral(workers)}${model ? `, model=${q(model)}` : ''})`;
    }
    default:
      return v;
  }
}

/** Генерирует код начиная с узла n (на вход которому пришло значение v) до выхода или до точки слияния stopAt. */
function emit(ctx: Ctx, n: GNode | undefined, v: string, depth: number, stopAt?: Set<string>): { lines: string[]; result?: string; reached?: string } {
  const C = COMMENT(ctx);
  if (!n) return { lines: [`${C} (нет продолжения)`, ret(ctx, v)] };
  if (depth > 60) return { lines: [`${C} слишком глубокая вложенность — граф упрощён`, ret(ctx, v)] };
  if (stopAt?.has(n.id)) return { lines: [], result: v, reached: n.id };
  const js = ctx.lang === 'js';
  const lines: string[] = [];
  const title = `${C} ${CATALOG[n.type].icon} ${nodeName(n)}`;

  // Голова цикла gate/evaluator → генерируем цикл.
  const loopEnd = ctx.loops.get(n.id);
  if (loopEnd) return emitLoop(ctx, n, loopEnd, v, depth, stopAt);

  switch (n.type) {
    case 'input': {
      const next = outs(ctx, n.id);
      return next.length === 1 ? emit(ctx, next[0], v, depth + 1, stopAt) : fanOut(ctx, n, v, depth, stopAt);
    }
    case 'output':
      return { lines: [ret(ctx, v)] };
    case 'gate': {
      const kind = String(n.data.check ?? 'nonempty');
      const cond = `check(${q(kind)}, ${v}, ${q(String(n.data.arg ?? ''))})`;
      return branch2(ctx, n, cond, v, v, 'pass', 'fail', depth, stopAt, title);
    }
    case 'guardrail': {
      const g = fresh(ctx, 'g');
      lines.push(title, assign(ctx, g, `guard(${q(String(n.data.mode ?? 'injection'))}, ${v})`));
      const okExpr = js ? `${g}.ok` : `${g}["ok"]`;
      const textExpr = js ? `${g}.text` : `${g}["text"]`;
      const b = branch2(ctx, n, okExpr, textExpr, textExpr, 'pass', 'block', depth, stopAt);
      return { ...b, lines: [...lines, ...b.lines] };
    }
    case 'router': {
      const label = fresh(ctx, 'label');
      const rcfg = clean({ labels: routesOf(n), model: n.data.model && n.data.model !== 'large' ? n.data.model : undefined, temperature: Number(n.data.temperature ?? 0) || undefined });
      const pyExtra = Object.entries(rcfg).filter(([k]) => k !== 'labels').map(([k, x]) => `, ${k}=${pyLiteral(x)}`).join('');
      lines.push(title, assign(ctx, label, js ? `route(${v}, ${JSON.stringify(rcfg)})` : `route(${v}, ${pyLiteral(routesOf(n))}${pyExtra})`));
      const handles = [...routesOf(n).filter((r) => outs(ctx, n.id, r).length), 'default'];
      handles.forEach((h, i) => {
        const target = outs(ctx, n.id, h)[0];
        const body = emit(ctx, target, v, depth + 1, stopAt);
        if (h === 'default') lines.push(js ? (i === 0 ? '{' : '} else {') : i === 0 ? 'if True:' : 'else:');
        else lines.push(js ? `${i === 0 ? 'if' : '} else if'} (${label} === ${q(h)}) {` : `${i === 0 ? 'if' : 'elif'} ${label} == ${q(h)}:`);
        lines.push(...indentLines(body.lines.length ? body.lines : [js ? '' : 'pass']));
      });
      if (js) lines.push('}');
      return { lines };
    }
    case 'evaluator':
      // Оценщик без цикла: просто проверка, дальше по pass
      return emit(ctx, outs(ctx, n.id, 'pass')[0], v, depth + 1, stopAt);
    case 'parallel':
      return fanOut(ctx, n, v, depth, stopAt, title);
    case 'merge':
    case 'blackboard':
      return { lines: [], result: v, reached: n.id };
    default: {
      const out = fresh(ctx, 'v');
      lines.push(title, assign(ctx, out, callExpr(ctx, n, v)));
      const next = outs(ctx, n.id);
      if (next.length > 1) {
        const f = fanOut(ctx, n, out, depth, stopAt);
        return { ...f, lines: [...lines, ...f.lines] };
      }
      const rest = emit(ctx, next[0], out, depth + 1, stopAt);
      return { ...rest, lines: [...lines, ...rest.lines] };
    }
  }
}

function branch2(ctx: Ctx, n: GNode, cond: string, vPass: string, vFail: string, hPass: string, hFail: string, depth: number, stopAt: Set<string> | undefined, title?: string) {
  const js = ctx.lang === 'js';
  const lines: string[] = title ? [title] : [];
  const pass = emit(ctx, outs(ctx, n.id, hPass)[0], vPass, depth + 1, stopAt);
  const failTarget = outs(ctx, n.id, hFail)[0];
  if (failTarget) {
    const fail = emit(ctx, failTarget, vFail, depth + 1, stopAt);
    lines.push(js ? `if (!(${cond})) {` : `if not (${cond}):`, ...indentLines(fail.lines.length ? fail.lines : [js ? '' : 'pass']));
    if (js) lines.push('}');
  } else if (hFail === 'block') {
    if (js) lines.push(`if (!(${cond})) return ${vFail};`);
    else lines.push(`if not (${cond}):`, `  return ${vFail}`);
  }
  return { lines: [...lines, ...pass.lines], result: pass.result, reached: pass.reached };
}

function fanOut(ctx: Ctx, n: GNode, v: string, depth: number, stopAt?: Set<string>, title?: string) {
  const js = ctx.lang === 'js';
  const C = COMMENT(ctx);
  const targets = outs(ctx, n.id);
  const lines: string[] = title ? [title] : [];
  // Точка слияния: первый merge/blackboard, куда сходятся ветки.
  const mergeIds = new Set(ctx.graph.nodes.filter((x) => x.type === 'merge' || x.type === 'blackboard').map((x) => x.id));
  const results: { v: string; from: string }[] = [];
  let reached: string | undefined;
  for (const t of targets) {
    const b = emit(ctx, t, v, depth + 1, new Set([...mergeIds, ...(stopAt ?? [])]));
    lines.push(...b.lines);
    if (b.reached && mergeIds.has(b.reached)) {
      reached = b.reached;
      const last = lastSourceInto(ctx, t, b.reached);
      results.push({ v: b.result ?? v, from: last ? nodeName(last) : 'input' });
    }
  }
  if (!reached) return { lines };
  const m = ctx.nodes.get(reached)!;
  const out = fresh(ctx, 'v');
  lines.push(`${C} ${CATALOG[m.type].icon} ${nodeName(m)}`);
  if (m.type === 'blackboard') {
    const entries = results.map((r) => (js ? `{ name: ${q(r.from)}, text: ${r.v} }` : `{"name": ${q(r.from)}, "text": ${r.v}}`));
    lines.push(assign(ctx, out, `board([${entries.join(', ')}])`));
  } else {
    lines.push(assign(ctx, out, `${m.data.mode === 'concat' ? 'concat' : 'vote'}([${results.map((r) => r.v).join(', ')}])`));
  }
  const rest = emit(ctx, outs(ctx, m.id)[0], out, depth + 1, stopAt);
  return { ...rest, lines: [...lines, ...rest.lines] };
}

function lastSourceInto(ctx: Ctx, start: GNode, mergeId: string): GNode | undefined {
  // Идём по единственным рёбрам от start до merge, запоминая последний узел.
  let cur: GNode | undefined = start;
  let prev: GNode | undefined;
  for (let i = 0; i < 50 && cur && cur.id !== mergeId; i++) {
    prev = cur;
    cur = ctx.flow.filter((e) => e.source === cur!.id).map((e) => ctx.nodes.get(e.target)!)[0];
  }
  return prev;
}

function emitLoop(ctx: Ctx, head: GNode, end: GNode, v: string, depth: number, stopAt?: Set<string>) {
  const js = ctx.lang === 'js';
  const C = COMMENT(ctx);
  ctx.loops.delete(head.id);
  const lines: string[] = [];
  // Тело цикла: цепочка от head до end (end — точка остановки).
  const body = (input: string) => emit(ctx, head, input, depth + 1, new Set([end.id, ...(stopAt ?? [])]));
  if (end.type === 'gate') {
    const res = fresh(ctx, 'r');
    lines.push(`${C} 🔁 ${ctx.ui === 'ru' ? 'повтор, пока проверка не пройдёт' : 'retry until the gate passes'}`);
    lines.push(js ? `let ${res} = '';` : `${res} = ""`);
    lines.push(js ? 'for (let attempt = 0; attempt < 20; attempt++) {' : 'for attempt in range(20):');
    const b = body(v);
    lines.push(...indentLines([...b.lines, js ? `${res} = ${b.result};` : `${res} = ${b.result}`]));
    const cond = `check(${q(String(end.data.check ?? 'nonempty'))}, ${res}, ${q(String(end.data.arg ?? ''))})`;
    lines.push(...indentLines([js ? `if (${cond}) break;` : `if ${cond}:`]));
    if (!js) lines.push('    break');
    if (js) lines.push('}');
    const pass = emit(ctx, outs(ctx, end.id, 'pass')[0], res, depth + 1, stopAt);
    ctx.loops.set(head.id, end);
    return { ...pass, lines: [...lines, ...pass.lines] };
  }
  // evaluator-optimizer
  const draft = fresh(ctx, 'draft');
  const ev = fresh(ctx, 'ev');
  const maxRounds = Math.max(1, Number(end.data.maxRounds ?? 2));
  const crit = criteriaOf(end);
  const model = end.data.model && end.data.model !== 'large' ? end.data.model : undefined;
  const evalCall = js ? `evaluate(${draft}, ${JSON.stringify(clean({ criteria: crit, model }))})` : `evaluate(${draft}, ${pyLiteral(crit)}${model ? `, model=${q(model)}` : ''})`;
  lines.push(`${C} 🧐 ${ctx.ui === 'ru' ? 'генератор + оценщик' : 'generator + evaluator'}`);
  const first = body(v);
  lines.push(...first.lines, js ? `let ${draft} = ${first.result};` : `${draft} = ${first.result}`);
  lines.push(js ? 'for (let round = 1; ; round++) {' : 'round_ = 1', ...(js ? [] : ['while True:']));
  lines.push(...indentLines([assign(ctx, ev, evalCall), js ? `if (${ev}.pass || round > ${maxRounds}) break;` : `if ${ev}["pass"] or round_ > ${maxRounds}:`]));
  if (!js) lines.push('    break');
  const again = body(js ? `${draft} + "\\n\\n" + ${ev}.feedback` : `${draft} + "\\n\\n" + ${ev}["feedback"]`);
  lines.push(...indentLines([...again.lines, js ? `${draft} = ${again.result};` : `${draft} = ${again.result}`, ...(js ? [] : ['round_ += 1'])]));
  if (js) lines.push('}');
  const pass = emit(ctx, outs(ctx, end.id, 'pass')[0], draft, depth + 1, stopAt);
  ctx.loops.set(head.id, end);
  return { ...pass, lines: [...lines, ...pass.lines] };
}

function findLoops(ctx: Ctx): void {
  const start = ctx.graph.nodes.find((n) => n.type === 'input');
  if (!start) return;
  // Предки по потоку (без fail-рёбер)
  const order: string[] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    order.push(id);
    for (const e of ctx.flow) if (e.source === id && e.sourceHandle !== 'fail') visit(e.target);
  };
  visit(start.id);
  for (const e of ctx.flow) {
    const src = ctx.nodes.get(e.source)!;
    if (e.sourceHandle === 'fail' && (src.type === 'gate' || src.type === 'evaluator') && order.indexOf(e.target) >= 0 && order.indexOf(e.target) < order.indexOf(src.id)) {
      ctx.loops.set(e.target, src);
    }
  }
}

function makeCtx(graph: Graph, lang: CodeLang, ui: Lang): Ctx {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  return { graph, lang, ui, nodes, flow: graph.edges.filter((e) => !isAttachEdge(e) && nodes.has(e.source) && nodes.has(e.target)), counter: 0, loops: new Map() };
}

/** Python-выражение одношагового узла (llm, tool, retriever, agent, orchestrator, supervisor); для остальных — само значение. */
export function nodeCallExpr(graph: Graph, node: GNode, value: string, ui: Lang = 'ru'): string {
  return callExpr(makeCtx(graph, 'python', ui), node, value);
}

/** Циклы графа: голова цикла → узел (gate/evaluator), который возвращает поток к ней по fail. */
export function loopHeads(graph: Graph): Map<string, GNode> {
  const ctx = makeCtx(graph, 'python', 'en');
  findLoops(ctx);
  return ctx.loops;
}

export function generateCode(graph: Graph, lang: CodeLang, ui: Lang = 'ru'): string {
  const ctx = makeCtx(graph, lang, ui);
  findLoops(ctx);
  const start = graph.nodes.find((n) => n.type === 'input');
  const header =
    lang === 'js'
      ? [`// ${ui === 'ru' ? 'Код сгенерирован из графа. Функция solve вызывается для каждого теста.' : 'Generated from the graph. solve() is called for every test.'}`]
      : [`# ${ui === 'ru' ? 'Код сгенерирован из графа. Функция solve вызывается для каждого теста.' : 'Generated from the graph. solve() is called for every test.'}`];
  const body = start ? emit(ctx, start, 'input', 0).lines : [ret(ctx, lang === 'js' ? "''" : '""')];
  if (lang === 'js') return [...header, 'function solve(input) {', ...indentLines(body), '}', ''].join('\n');
  // Внутри генерации отступ — 2 пробела; для Python по PEP 8 удваиваем до 4.
  const py = indentLines(body.length ? body : ['pass']).map((l) => l.replace(/^( +)/, (m) => m + m));
  return [...header, 'def solve(input):', ...py, ''].join('\n');
}

export const STARTER_CODE: Record<CodeLang, (ui: Lang) => string> = {
  js: (ui) =>
    [
      ui === 'ru' ? '// Напишите функцию solve(input): она получает текст теста и возвращает ответ.' : '// Write solve(input): it receives the test text and returns the answer.',
      ui === 'ru' ? '// Доступно: llm, tool, retrieve, guard, check, route, vote, concat, board, evaluate, agent, orchestrate, supervise, log' : '// Available: llm, tool, retrieve, guard, check, route, vote, concat, board, evaluate, agent, orchestrate, supervise, log',
      'function solve(input) {',
      "  return llm({ prompt: '{{input}}', input });",
      '}',
      '',
    ].join('\n'),
  python: (ui) =>
    [
      ui === 'ru' ? '# Напишите функцию solve(input): она получает текст теста и возвращает ответ.' : '# Write solve(input): it receives the test text and returns the answer.',
      ui === 'ru' ? '# Доступно: llm, tool, retrieve, guard, check, route, vote, concat, board, evaluate, agent, orchestrate, supervise, log' : '# Available: llm, tool, retrieve, guard, check, route, vote, concat, board, evaluate, agent, orchestrate, supervise, log',
      'def solve(input):',
      '    return llm("{{input}}", input=input)',
      '',
    ].join('\n'),
};
