import { round } from '../core/mockllm';
import { countTokens } from '../core/tokenizer';
import { MODELS, type Lang, type ModelName } from '../core/types';
import type { Env, Metrics, Session, TraceEvent } from './types';

export function createEnv(lang: Lang, seed = 1, session?: Session, human?: 'approve' | 'reject'): Env {
  return { lang, seed, callIndex: 0, trace: [], session: session ?? { memory: {} }, human };
}

export function emit(env: Env, ev: TraceEvent): void {
  env.trace.push({ nodeId: env.nodeId, ...ev });
  if (env.trace.length > 2000) throw new Error('Trace overflow');
}

/** Учёт «внутреннего» вызова LLM (шаг агента, план, синтез) — с токенами и стоимостью. */
export function accountLLM(env: Env, prompt: string, output: string, model: ModelName = 'large', agent?: string): void {
  env.callIndex++;
  const spec = MODELS[model];
  const tokens = Math.min(countTokens(prompt), spec.context) + countTokens(output);
  emit(env, { kind: 'llm', text: output, tokens, cost: round(tokens * spec.price), model, agent });
}

export function metricsOf(trace: TraceEvent[]): Metrics {
  let tokens = 0;
  let cost = 0;
  let llmCalls = 0;
  let toolCalls = 0;
  for (const e of trace) {
    if (e.kind === 'llm') {
      tokens += e.tokens ?? 0;
      cost += e.cost ?? 0;
      llmCalls++;
    }
    if (e.kind === 'tool') toolCalls++;
  }
  return { tokens, cost: round(cost), llmCalls, toolCalls };
}

export function L(env: Env | Lang, ru: string, en: string): string {
  const lang = typeof env === 'string' ? env : env.lang;
  return lang === 'ru' ? ru : en;
}
