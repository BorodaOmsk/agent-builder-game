import { hashString } from '../core/rng';
import { tr, type Lang } from '../core/types';
import type { CaseView, LevelDef, PromptCfg, StarRule, TestCase } from '../levels/types';
import { createEnv, emit, metricsOf } from './env';
import { runGraph } from './interpreter';
import { llm } from './primitives';
import type { Env, Graph, Metrics, Session, TraceEvent } from './types';

export type Solution =
  | { kind: 'prompt'; prompt: PromptCfg }
  | { kind: 'graph'; graph: Graph }
  /** Код игрока, выполняемый в том же процессе (используется в тестах; в браузере код идёт через Web Worker). */
  | { kind: 'fn'; run: (input: string, env: Env) => string };

export interface ExecResult {
  output: string;
  trace: TraceEvent[];
  error?: string;
}

export interface CaseResult extends CaseView {
  id: string;
  checks: { label: string; ok: boolean }[];
  passed: boolean;
}

export interface LevelResult {
  passed: boolean;
  stars: number;
  cases: CaseResult[];
  totals: Metrics;
}

export function caseSeed(level: LevelDef, tc: TestCase): number {
  return hashString(`${level.id}/${tc.id}`);
}

export function caseTurns(tc: TestCase, lang: Lang): string[] {
  return [...(tc.turns ?? []).map((t) => tr(t, lang)), tr(tc.input, lang)];
}

function runOnce(solution: Solution, input: string, env: Env): { output: string; error?: string } {
  if (solution.kind === 'prompt') {
    const p = solution.prompt;
    const output = llm(env, { system: p.system, prompt: p.prompt, input, temperature: p.temperature, model: p.model });
    emit(env, { kind: 'output', text: output });
    return { output };
  }
  if (solution.kind === 'graph') return runGraph(solution.graph, input, env);
  try {
    const output = String(solution.run(input, env) ?? '');
    emit(env, { kind: 'output', text: output });
    return { output };
  } catch (e) {
    const msg = (e as Error).message;
    emit(env, { kind: 'error', text: msg });
    return { output: '', error: msg };
  }
}

export function executeCase(level: LevelDef, solution: Solution, tc: TestCase, lang: Lang): ExecResult {
  const session: Session = { memory: {} };
  const trace: TraceEvent[] = [];
  const turns = caseTurns(tc, lang);
  let last: { output: string; error?: string } = { output: '' };
  turns.forEach((turn, i) => {
    const env = createEnv(lang, caseSeed(level, tc) + i, session, tc.human);
    if (level.force) env.force = level.force;
    if (turns.length > 1) emit(env, { kind: 'info', text: `💬 ${i + 1}/${turns.length}: ${turn}` });
    last = runOnce(solution, turn, env);
    trace.push(...env.trace);
  });
  return { output: last.output, error: last.error, trace };
}

export function evaluateCase(tc: TestCase, exec: ExecResult, lang: Lang): CaseResult {
  const view: CaseView = {
    output: exec.output,
    trace: exec.trace,
    metrics: metricsOf(exec.trace),
    error: exec.error,
    lang,
    input: tr(tc.input, lang),
  };
  const checks = tc.checks.map((c) => {
    let ok: boolean;
    try {
      ok = !exec.error && c.test(view);
    } catch {
      ok = false;
    }
    return { label: tr(c.label, lang), ok };
  });
  return { ...view, id: tc.id, checks, passed: checks.every((c) => c.ok) };
}

function ruleOk(rule: StarRule | undefined, totals: Metrics, nodes?: number): boolean {
  if (!rule) return true;
  if (rule.metric === 'nodes') return nodes === undefined || nodes <= rule.max;
  return totals[rule.metric] <= rule.max + 1e-9;
}

export function summarize(level: LevelDef, cases: CaseResult[], nodes?: number): LevelResult {
  const totals: Metrics = { tokens: 0, cost: 0, llmCalls: 0, toolCalls: 0 };
  for (const c of cases) {
    totals.tokens += c.metrics.tokens;
    totals.cost += c.metrics.cost;
    totals.llmCalls += c.metrics.llmCalls;
    totals.toolCalls += c.metrics.toolCalls;
  }
  totals.cost = Math.round(totals.cost * 10000) / 10000;
  const passed = cases.length > 0 && cases.every((c) => c.passed);
  let stars = 0;
  if (passed) {
    stars = 1;
    if (ruleOk(level.stars?.two, totals, nodes)) {
      stars = 2;
      if (ruleOk(level.stars?.three, totals, nodes)) stars = 3;
    }
  }
  return { passed, stars, cases, totals };
}

export function runLevel(level: LevelDef, solution: Solution, lang: Lang): LevelResult {
  const cases = (level.tests ?? []).map((tc) => evaluateCase(tc, executeCase(level, solution, tc, lang), lang));
  const nodes = solution.kind === 'graph' ? solution.graph.nodes.length : undefined;
  return summarize(level, cases, nodes);
}
