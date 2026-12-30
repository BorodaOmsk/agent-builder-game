/** Мультиагентные паттерны: orchestrator-workers и supervisor (иерархия). */
import { splitTasks } from '../core/mockllm';
import type { ModelName } from '../core/types';
import { classifyCategory } from '../core/world';
import { runAgent, type AgentCfg } from './agent';
import { L, accountLLM, emit } from './env';
import { llm, type LlmCfg } from './primitives';
import type { Env } from './types';

export type WorkerCfg = { kind: 'llm'; name?: string; llm: LlmCfg } | { kind: 'agent'; name?: string; agent: AgentCfg };

export interface TeamCfg {
  model?: ModelName;
  workers: WorkerCfg[];
}

function runWorker(env: Env, w: WorkerCfg, task: string): { text: string; ok: boolean } {
  if (w.kind === 'llm') return { text: llm(env, { ...w.llm, input: task }), ok: true };
  return runAgent(env, w.agent, task, 1);
}

function workerName(w: WorkerCfg, i: number): string {
  return w.name || (w.kind === 'agent' ? w.agent.name : undefined) || `worker${i + 1}`;
}

/** Оркестратор сам решает, на какие подзадачи разбить работу, раздаёт их исполнителям и собирает итог. */
export function orchestrate(env: Env, cfg: TeamCfg, task: string): string {
  if (!cfg.workers.length) throw new Error(L(env, 'У оркестратора нет исполнителей', 'Orchestrator has no workers'));
  const model = cfg.model ?? 'large';
  const subtasks = splitTasks(task);
  accountLLM(env, `Plan: ${subtasks.map((s) => s.slice(0, 30)).join(' | ')}`, subtasks.map((s, i) => `${i + 1}. ${s}`).join('\n'), model, 'orchestrator');
  const results: string[] = [];
  subtasks.forEach((sub, i) => {
    const w = cfg.workers[i % cfg.workers.length];
    emit(env, { kind: 'delegate', agent: 'orchestrator', text: `→ ${workerName(w, i % cfg.workers.length)}: ${sub.slice(0, 50)}` });
    results.push(runWorker(env, w, sub).text);
  });
  const out = results.join('\n');
  accountLLM(env, 'Synthesize results', out, model, 'orchestrator');
  return out;
}

/** Супервизор отдаёт каждую подзадачу профильному специалисту и проверяет результат. */
export function supervise(env: Env, cfg: TeamCfg, task: string): string {
  if (!cfg.workers.length) throw new Error(L(env, 'У супервизора нет команды', 'Supervisor has no team'));
  const model = cfg.model ?? 'large';
  const subtasks = splitTasks(task);
  accountLLM(env, `Plan: ${task.slice(0, 80)}`, subtasks.map((s, i) => `${i + 1}. ${s}`).join('\n'), model, 'supervisor');
  const results: string[] = [];
  for (const sub of subtasks) {
    const cat = classifyCategory(sub);
    const order = [...cfg.workers].sort((a, b) => {
      const sa = a.kind === 'agent' && a.agent.specialty === cat ? 0 : 1;
      const sb = b.kind === 'agent' && b.agent.specialty === cat ? 0 : 1;
      return sa - sb;
    });
    let res = { text: '', ok: false };
    for (let attempt = 0; attempt < Math.min(2, order.length); attempt++) {
      const w = order[attempt];
      emit(env, { kind: 'delegate', agent: 'supervisor', text: `→ ${workerName(w, attempt)} [${cat}]: ${sub.slice(0, 50)}` });
      res = runWorker(env, w, sub);
      accountLLM(env, `Review: ${res.text.slice(0, 80)}`, res.ok ? 'OK' : 'REDO', model, 'supervisor');
      if (res.ok) break;
    }
    results.push(res.text);
  }
  return results.join('\n');
}
