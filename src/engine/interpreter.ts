/**
 * Интерпретатор графа: обходит узлы по рёбрам потока данных (очередь FIFO — порядок детерминирован),
 * пишет события в trace. Подключения (инструменты к агенту, команда, передача) — не поток, а вызовы.
 */
import type { Criterion } from '../core/mockllm';
import type { Category } from '../core/world';
import { runAgent, type AgentCfg } from './agent';
import { CATALOG } from './catalog';
import { L, emit } from './env';
import { orchestrate, supervise, type WorkerCfg } from './multi';
import { board, check, concat, evaluate, guard, llm, retrieve, route, tool, vote, type CheckKind, type GuardMode } from './primitives';
import { isAttachEdge, type Env, type GEdge, type GNode, type Graph } from './types';

export const MAX_NODE_VISITS = 20;
export const MAX_TOTAL_STEPS = 400;

export interface GraphRunResult {
  output: string;
  error?: string;
}

function byId(graph: Graph): Map<string, GNode> {
  return new Map(graph.nodes.map((n) => [n.id, n]));
}

export function nodeName(n: GNode): string {
  return String(n.data.name || n.data.label || n.id);
}

export function agentCfgOf(graph: Graph, node: GNode, depth = 0): AgentCfg {
  const nodes = byId(graph);
  const attached = graph.edges
    .filter((e) => e.target === node.id && e.sourceHandle === 'attach')
    .map((e) => nodes.get(e.source))
    .filter((n): n is GNode => !!n);
  const d = node.data;
  const mem = attached.find((n) => n.type === 'memory');
  const ret = attached.find((n) => n.type === 'retriever');
  const cfg: AgentCfg = {
    name: nodeName(node),
    system: d.system ?? '',
    specialty: (d.specialty ?? '') as Category | '',
    maxSteps: Number(d.maxSteps ?? 0),
    model: d.model ?? 'large',
    tools: attached.filter((n) => n.type === 'tool').map((n) => String(n.data.tool)),
    mcp: attached.filter((n) => n.type === 'mcp').map((n) => String(n.data.server)),
  };
  const toolNodes = attached.filter((n) => n.type === 'tool');
  const descriptions = Object.fromEntries(toolNodes.filter((n) => String(n.data.description ?? '').trim()).map((n) => [String(n.data.tool), String(n.data.description)]));
  if (Object.keys(descriptions).length) cfg.toolDescriptions = descriptions;
  if (mem) cfg.memory = { mode: mem.data.mode === 'summary' ? 'summary' : 'buffer', size: Number(mem.data.size ?? 2) };
  if (ret) cfg.retriever = { k: Number(ret.data.k ?? 1), mode: ret.data.mode === 'semantic' ? 'semantic' : 'keyword' };
  if (attached.some((n) => n.type === 'human')) cfg.human = true;
  if (depth < 3) {
    const handoffs = graph.edges
      .filter((e) => e.source === node.id && e.sourceHandle === 'handoff')
      .map((e) => nodes.get(e.target))
      .filter((n): n is GNode => !!n && n.type === 'agent' && n.id !== node.id)
      .map((n) => agentCfgOf(graph, n, depth + 1));
    if (handoffs.length) cfg.handoffs = handoffs;
  }
  return cfg;
}

export function teamOf(graph: Graph, node: GNode): WorkerCfg[] {
  const nodes = byId(graph);
  return graph.edges
    .filter((e) => e.source === node.id && e.sourceHandle === 'team')
    .map((e) => nodes.get(e.target))
    .filter((n): n is GNode => !!n && (n.type === 'agent' || n.type === 'llm'))
    .map((n): WorkerCfg =>
      n.type === 'agent'
        ? { kind: 'agent', name: nodeName(n), agent: agentCfgOf(graph, n) }
        : { kind: 'llm', name: nodeName(n), llm: { system: n.data.system ?? '', prompt: n.data.prompt ?? '{{input}}', temperature: Number(n.data.temperature ?? 0), model: n.data.model ?? 'large' } },
    );
}

export function routesOf(node: GNode): string[] {
  return CATALOG.router.outputs(node.data).filter((r) => r !== 'default');
}

export function criteriaOf(node: GNode): Criterion[] {
  return String(node.data.criteria ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean) as Criterion[];
}

interface Emission {
  handle: string;
  value: string;
}

export function runGraph(graph: Graph, input: string, env: Env): GraphRunResult {
  const nodes = byId(graph);
  const start = graph.nodes.find((n) => n.type === 'input');
  if (!start) return { output: '', error: L(env, 'Нет узла «Вход»', 'No Input node') };
  const flow: GEdge[] = graph.edges.filter((e) => !isAttachEdge(e) && nodes.has(e.source) && nodes.has(e.target));
  const incoming = new Map<string, number>();
  for (const e of flow) incoming.set(e.target, (incoming.get(e.target) ?? 0) + 1);

  const queue: { nodeId: string; value: string; from: string }[] = [{ nodeId: start.id, value: input, from: '' }];
  const inbox = new Map<string, { from: string; value: string }[]>();
  const visits = new Map<string, number>();
  let total = 0;
  let output: string | undefined;

  const lastInput = new Map<string, string>();
  const send = (node: GNode, emissions: Emission[]) => {
    for (const em of emissions) {
      for (const e of flow) {
        if (e.source !== node.id || (e.sourceHandle || 'out') !== em.handle) continue;
        // Gate → fail назад к уже выполненному узлу = повтор с тем же входом.
        const retry = node.type === 'gate' && em.handle === 'fail' && lastInput.has(e.target);
        if (retry) emit(env, { kind: 'info', text: L(env, '↩ повтор', '↩ retry') });
        queue.push({ nodeId: e.target, value: retry ? lastInput.get(e.target)! : em.value, from: node.id });
      }
    }
  };

  const fire = (node: GNode, value: string, gathered?: { from: string; value: string }[]) => {
    lastInput.set(node.id, value);
    const v = (visits.get(node.id) ?? 0) + 1;
    visits.set(node.id, v);
    total++;
    if (v > MAX_NODE_VISITS || total > MAX_TOTAL_STEPS) {
      throw new Error(L(env, `Похоже на бесконечный цикл (узел «${nodeName(node)}»)`, `Looks like an infinite loop (node "${nodeName(node)}")`));
    }
    env.nodeId = node.id;
    emit(env, { kind: 'node', text: nodeName(node) });
    const d = node.data;
    let out: Emission[] = [];
    switch (node.type) {
      case 'input':
      case 'parallel':
        out = [{ handle: 'out', value }];
        break;
      case 'output':
        output = value;
        emit(env, { kind: 'output', text: value });
        break;
      case 'llm':
        out = [{ handle: 'out', value: llm(env, { system: d.system, prompt: d.prompt ?? '{{input}}', input: value, temperature: Number(d.temperature ?? 0), model: d.model }) }];
        break;
      case 'gate':
        out = [{ handle: check(env, (d.check ?? 'nonempty') as CheckKind, value, d.arg ?? '') ? 'pass' : 'fail', value }];
        break;
      case 'router': {
        const label = route(env, { labels: routesOf(node), model: d.model, temperature: Number(d.temperature ?? 0) }, value);
        const hasEdge = flow.some((e) => e.source === node.id && e.sourceHandle === label);
        out = [{ handle: hasEdge ? label : 'default', value }];
        break;
      }
      case 'merge': {
        const values = (gathered ?? [{ from: '', value }]).map((g) => g.value);
        out = [{ handle: 'out', value: d.mode === 'concat' ? concat(env, values) : vote(env, values) }];
        break;
      }
      case 'blackboard': {
        const entries = (gathered ?? [{ from: '', value }]).map((g) => ({ name: nodes.get(g.from) ? nodeName(nodes.get(g.from)!) : 'input', text: g.value }));
        out = [{ handle: 'out', value: board(env, entries) }];
        break;
      }
      case 'tool':
        out = [{ handle: 'out', value: tool(env, String(d.tool), value) }];
        break;
      case 'retriever':
        out = [{ handle: 'out', value: retrieve(env, value, Number(d.k ?? 1), d.mode === 'semantic' ? 'semantic' : 'keyword') }];
        break;
      case 'agent':
        out = [{ handle: 'out', value: runAgent(env, agentCfgOf(graph, node), value).text }];
        break;
      case 'evaluator': {
        const res = evaluate(env, { criteria: criteriaOf(node), model: d.model }, value);
        const maxRounds = Math.max(1, Number(d.maxRounds ?? 2));
        if (res.pass) out = [{ handle: 'pass', value }];
        else if (v <= maxRounds) out = [{ handle: 'fail', value: `${value}\n\n${res.feedback}` }];
        else {
          emit(env, { kind: 'info', text: L(env, 'Лимит раундов исчерпан — отдаю как есть', 'Round limit reached — passing as is') });
          out = [{ handle: 'pass', value }];
        }
        break;
      }
      case 'guardrail': {
        const g = guard(env, (d.mode ?? 'injection') as GuardMode, value);
        out = [{ handle: g.ok ? 'pass' : 'block', value: g.text }];
        break;
      }
      case 'orchestrator':
        out = [{ handle: 'out', value: orchestrate(env, { model: d.model, workers: teamOf(graph, node) }, value) }];
        break;
      case 'supervisor':
        out = [{ handle: 'out', value: supervise(env, { model: d.model, workers: teamOf(graph, node) }, value) }];
        break;
      default:
        break;
    }
    send(node, out);
  };

  try {
    for (;;) {
      if (!queue.length) {
        // Слияния, дождавшиеся не всех веток (например, после маршрутизатора), срабатывают с тем, что есть.
        const pending = [...inbox.entries()].find(([, items]) => items.length > 0);
        if (!pending) break;
        inbox.set(pending[0], []);
        fire(nodes.get(pending[0])!, pending[1][0].value, pending[1]);
        continue;
      }
      const item = queue.shift()!;
      const node = nodes.get(item.nodeId)!;
      if (node.type === 'merge' || node.type === 'blackboard') {
        const box = inbox.get(node.id) ?? [];
        box.push({ from: item.from, value: item.value });
        inbox.set(node.id, box);
        if (box.length >= (incoming.get(node.id) ?? 1)) {
          inbox.set(node.id, []);
          fire(node, box[0].value, box);
        }
        continue;
      }
      fire(node, item.value);
    }
  } catch (e) {
    const msg = (e as Error).message;
    emit(env, { kind: 'error', text: msg });
    return { output: output ?? '', error: msg };
  }
  env.nodeId = undefined;
  if (output === undefined) {
    const msg = L(env, 'Ответ не дошёл до узла «Выход»', 'Nothing reached the Output node');
    emit(env, { kind: 'error', text: msg });
    return { output: '', error: msg };
  }
  return { output };
}
