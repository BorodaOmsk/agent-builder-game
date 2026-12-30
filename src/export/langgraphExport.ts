/**
 * Экспорт графа в Python-файл на LangGraph: каждый узел игры становится узлом StateGraph,
 * ветвления (роутер, gate, guardrail, evaluator) — условными рёбрами, слияние — ожиданием всех веток.
 * Узлы-конфигурации (инструмент, память, поиск, человек, члены команды) в граф не входят: это настройки агента.
 */
import { loopHeads, nodeCallExpr, pyLiteral } from '../codegen/codegen';
import type { Lang } from '../core/types';
import { criteriaOf, nodeName, routesOf } from '../engine/interpreter';
import { isAttachEdge, type GEdge, type GNode, type Graph } from '../engine/types';
import { RUNTIME } from './runtime';

const q = (s: string) => JSON.stringify(s);
const BRANCHING = new Set(['router', 'gate', 'guardrail', 'evaluator']);

export function exportLangGraph(graph: Graph, ui: Lang = 'ru'): string {
  const ru = ui === 'ru';
  const nodesById = new Map(graph.nodes.map((n) => [n.id, n]));
  const flow = graph.edges.filter((e) => !isAttachEdge(e) && nodesById.has(e.source) && nodesById.has(e.target));
  const start = graph.nodes.find((n) => n.type === 'input');

  // Узлы, достижимые от входа по потоку данных.
  const included = new Set<string>();
  const visit = (id: string) => {
    if (included.has(id)) return;
    included.add(id);
    flow.filter((e) => e.source === id).forEach((e) => visit(e.target));
  };
  if (start) visit(start.id);
  const nodes = graph.nodes.filter((n) => included.has(n.id));

  // Читаемые уникальные имена узлов LangGraph.
  const names = new Map<string, string>();
  const used = new Set<string>();
  for (const n of nodes) {
    let base = 'n_' + n.id.replace(/\W/g, '_');
    while (used.has(base)) base += '_';
    used.add(base);
    names.set(n.id, base);
  }
  const nm = (id: string) => names.get(id)!;

  // Циклы: голова → завершающий узел (gate/evaluator).
  const loops = loopHeads(graph);
  const headOf = new Map<string, string>();
  loops.forEach((end, head) => headOf.set(end.id, head));
  const isBack = (e: GEdge) => e.sourceHandle === 'fail' && headOf.get(e.source) === e.target;

  const flowIn = (id: string) => flow.filter((e) => e.target === id && included.has(e.source) && !isBack(e));
  const outsOf = (id: string, handle?: string) => flow.filter((e) => e.source === id && (handle === undefined || (e.sourceHandle || 'out') === handle));
  const firstTarget = (id: string, handle: string) => outsOf(id, handle)[0]?.target;

  /** Выражение, дающее входное значение узла. */
  const inputExpr = (n: GNode): string => {
    if (n.type === 'input') return 's["input"]';
    const preds = [...new Set(flowIn(n.id).map((e) => e.source))];
    const get = (p: string) => `s["out"][${q(nm(p))}]`;
    let base: string;
    if (n.type === 'merge' || n.type === 'blackboard') base = `[${preds.map(get).join(', ')}]`;
    else if (preds.length === 0) base = '""';
    else if (preds.length === 1) base = get(preds[0]);
    else base = `_latest(s, [${preds.map((p) => q(nm(p))).join(', ')}])`;
    // Голова цикла с оценщиком получает черновик с замечаниями.
    const end = loops.get(n.id);
    if (end?.type === 'evaluator') return `_retry(s, ${q('retry_' + nm(n.id))}, ${base})`;
    return base;
  };

  // ----- функции узлов -----
  const funcs: string[] = [];
  for (const n of nodes) {
    const id = nm(n.id);
    const title = `${nodeName(n)} (${n.type})`.replace(/\s+/g, ' ');
    const lines: string[] = [`def ${id}(s):`, `    # ${title}`, `    v = ${inputExpr(n)}`];
    const done = (res: string, extra = '') => `    return {"out": {${q(id)}: ${res}${extra}}, "final": ${res}, "trail": [${q(id)}]}`;
    switch (n.type) {
      case 'input':
      case 'output':
      case 'parallel':
        lines.push(done('v'));
        break;
      case 'merge':
        lines.push(`    res = ${n.data.mode === 'concat' ? 'concat' : 'vote'}(v)`, done('res'));
        break;
      case 'blackboard': {
        const preds = [...new Set(flowIn(n.id).map((e) => e.source))];
        const entries = preds.map((p, i) => `{"name": ${q(nodeName(nodesById.get(p)!))}, "text": v[${i}]}`);
        lines.push(`    # ${ru ? 'записи участников; пропущенные ветки не попадают на доску' : 'participants notes; skipped branches are left out'}`);
        lines.push(`    entries = [${entries.join(', ')}]`, `    res = board(entries[: len(v)])`, done('res'));
        break;
      }
      case 'router': {
        const labels = routesOf(n);
        const extra = Object.entries({ model: n.data.model && n.data.model !== 'large' ? n.data.model : undefined, temperature: Number(n.data.temperature ?? 0) || undefined })
          .filter(([, x]) => x !== undefined)
          .map(([k, x]) => `, ${k}=${pyLiteral(x)}`)
          .join('');
        lines.push(`    label = route(v, ${pyLiteral(labels)}${extra})`, done('v', `, ${q(id + '__route')}: label`));
        break;
      }
      case 'gate': {
        const kind = q(String(n.data.check ?? 'nonempty'));
        const ok = `check(${kind}, v, ${q(String(n.data.arg ?? ''))})`;
        const hasFail = outsOf(n.id, 'fail').length > 0;
        if (headOf.has(n.id)) {
          lines.push(`    ok = ${ok}`, `    tries = s["out"].get(${q('tries_' + id)}, 0) + 1`, `    fail = (not ok) and tries < 20  # ${ru ? 'не больше 20 повторов' : 'at most 20 retries'}`);
          lines.push(done('v', `, ${q('tries_' + id)}: tries, ${q(id + '__route')}: "fail" if fail else "pass"`));
        } else {
          lines.push(`    ok = ${ok}`, done('v', `, ${q(id + '__route')}: ${hasFail ? '"pass" if ok else "fail"' : '"pass"'}`));
        }
        break;
      }
      case 'guardrail':
        lines.push(`    g = guard(${q(String(n.data.mode ?? 'injection'))}, v)`, done('g["text"]', `, ${q(id + '__route')}: "pass" if g["ok"] else "block"`));
        break;
      case 'evaluator': {
        const model = n.data.model && n.data.model !== 'large' ? `, model=${q(String(n.data.model))}` : '';
        lines.push(`    ev = evaluate(v, ${pyLiteral(criteriaOf(n))}${model})`);
        const head = headOf.get(n.id);
        if (head) {
          const max = Math.max(1, Number(n.data.maxRounds ?? 2));
          lines.push(`    rounds = s["out"].get(${q('rounds_' + id)}, 0) + 1`, `    again = (not ev["pass"]) and rounds <= ${max}  # ${ru ? 'не больше maxRounds доработок' : 'at most maxRounds revisions'}`);
          lines.push(`    out = {${q(id)}: v, ${q('rounds_' + id)}: rounds, ${q(id + '__route')}: "fail" if again else "pass"}`);
          lines.push(`    if again:`, `        out[${q('retry_' + nm(head))}] = v + "\\n\\n" + ev["feedback"]`, `    return {"out": out, "final": v, "trail": [${q(id)}]}`);
        } else {
          lines.push(done('v', `, ${q(id + '__route')}: "pass"`));
        }
        break;
      }
      default:
        lines.push(`    res = ${nodeCallExpr(graph, n, 'v', ui)}`, done('res'));
    }
    funcs.push(lines.join('\n'));
  }

  // ----- рёбра -----
  const edges: string[] = [];
  if (start) edges.push(`g.add_edge(START, ${q(nm(start.id))})`);
  const joins = new Map<string, string[]>();
  const isJoin = (id: string) => nodesById.get(id)!.type === 'merge' || nodesById.get(id)!.type === 'blackboard';
  for (const n of nodes) {
    const id = nm(n.id);
    if (BRANCHING.has(n.type)) {
      const map = new Map<string, string>();
      if (n.type === 'router') {
        const dflt = firstTarget(n.id, 'default');
        for (const label of routesOf(n)) {
          const t = firstTarget(n.id, label) ?? dflt;
          if (t) map.set(label, nm(t));
        }
        if (dflt) map.set('default', nm(dflt));
      } else {
        const hFail = n.type === 'guardrail' ? 'block' : 'fail';
        const pass = firstTarget(n.id, 'pass');
        const fail = firstTarget(n.id, hFail);
        if (pass) map.set('pass', nm(pass));
        if (fail) map.set(hFail, nm(fail));
        // Gate без fail-ветки продолжает по pass, как и в сгенерированном для игры коде.
        else if (pass && n.type === 'gate') map.set('fail', nm(pass));
      }
      if (!map.size) {
        edges.push(`g.add_edge(${q(id)}, END)`);
        continue;
      }
      const table = `{${[...map].map(([k, v]) => `${q(k)}: ${q(v)}`).join(', ')}}`;
      const dest = [...new Set([...map.values()])];
      edges.push(`g.add_conditional_edges(${q(id)}, lambda s: ${table}.get(s["out"][${q(id + '__route')}], END), [${dest.map(q).join(', ')}, END])`);
      continue;
    }
    const targets = [...new Set(outsOf(n.id).map((e) => e.target))];
    if (!targets.length) edges.push(`g.add_edge(${q(id)}, END)`);
    for (const t of targets) {
      if (isJoin(t)) joins.set(t, [...(joins.get(t) ?? []), id]);
      else edges.push(`g.add_edge(${q(id)}, ${q(nm(t))})`);
    }
  }
  for (const [t, preds] of joins) edges.push(preds.length === 1 ? `g.add_edge(${q(preds[0])}, ${q(nm(t))})` : `g.add_edge([${preds.map(q).join(', ')}], ${q(nm(t))})`);

  const header = [
    ru ? '# Агентная система, собранная в игре Agent Builder, на LangGraph. Один файл, запускается как есть.' : '# An agent system built in the Agent Builder game, on LangGraph. A single file, runs as is.',
    '#',
    ru ? '# Установка:   pip install langgraph langchain-openai' : '# Install:      pip install langgraph langchain-openai',
    ru ? '# Настройка:   OPENAI_API_KEY, MODEL_LARGE (и по желанию MODEL_SMALL, EMBEDDING_MODEL)' : '# Configure:    OPENAI_API_KEY, MODEL_LARGE (optionally MODEL_SMALL, EMBEDDING_MODEL)',
    ru ? '#              Для совместимых серверов добавьте OPENAI_BASE_URL.' : '#               For compatible servers also set OPENAI_BASE_URL.',
    ru ? '# Запуск:       python agent_system.py "Где задача SUP-101?"' : '# Run:          python agent_system.py "Where is issue SUP-101?"',
    '#',
    ru
      ? '# Инструменты и база знаний ниже — демо-заглушки (см. TODO). Цикл агента (ReAct) написан вручную в блоке runtime, а граф системы — это StateGraph.'
      : '# The tools and the knowledge base below are demo stubs (see TODO). The agent loop (ReAct) is hand-written in the runtime block; the system itself is a StateGraph.',
    '',
  ].join('\n');

  const graphCode = [
    '# ===== ' + (ru ? 'Граф системы (сгенерировано из графа игры)' : 'System graph (generated from the game graph)') + ' =====',
    'from typing import Annotated, TypedDict',
    '',
    'from langgraph.graph import END, START, StateGraph',
    '',
    '',
    'def _merge(a, b):',
    '    return {**(a or {}), **(b or {})}',
    '',
    '',
    'def _concat(a, b):',
    '    return (a or []) + (b or [])',
    '',
    '',
    'def _last(a, b):',
    '    return b',
    '',
    '',
    'class State(TypedDict):',
    '    input: str',
    `    out: Annotated[dict, _merge]  # ${ru ? 'результат каждого узла по его имени' : 'result of every node by its name'}`,
    `    final: Annotated[str, _last]  # ${ru ? 'ответ последнего выполненного узла' : 'answer of the last executed node'}`,
    `    trail: Annotated[list, _concat]  # ${ru ? 'порядок выполнения узлов' : 'order in which nodes ran'}`,
    '',
    '',
    'def _latest(s, ids):',
    `    """${ru ? 'Значение узла из списка, выполнявшегося последним (ветки сходятся без слияния).' : 'Value of the node from the list that ran last (branches converge without a merge).'}"""`,
    '    for name in reversed(s["trail"]):',
    '        if name in ids:',
    '            return s["out"][name]',
    '    return ""',
    '',
    '',
    'def _retry(s, key, base):',
    `    """${ru ? 'Черновик с замечаниями оценщика при доработке, иначе обычный вход.' : 'Draft with evaluator feedback on a revision, otherwise the normal input.'}"""`,
    '    return s["out"].get(key) or base',
    '',
    '',
    funcs.join('\n\n\n'),
    '',
    '',
    'def build_graph():',
    '    g = StateGraph(State)',
    ...nodes.map((n) => `    g.add_node(${q(nm(n.id))}, ${nm(n.id)})`),
    ...edges.map((e) => '    ' + e),
    '    return g.compile()',
    '',
    '',
    'GRAPH = build_graph()',
    '',
    '',
    'def solve(input):',
    '    result = GRAPH.invoke({"input": input, "out": {}, "final": "", "trail": []}, config={"recursion_limit": 200})',
    '    return result["final"]',
    '',
    '',
    'if __name__ == "__main__":',
    '    question = " ".join(sys.argv[1:]) or input("Question: ")',
    '    print(solve(question))',
    '',
  ].join('\n');

  return [header, RUNTIME.backendLangchain.trimEnd(), '', '', RUNTIME.common.trimEnd(), '', '', graphCode].join('\n');
}


