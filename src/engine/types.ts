import type { Lang, LLMMeta, ModelName } from '../core/types';

export type NodeType =
  | 'input'
  | 'output'
  | 'llm'
  | 'gate'
  | 'router'
  | 'parallel'
  | 'merge'
  | 'tool'
  | 'agent'
  | 'memory'
  | 'retriever'
  | 'evaluator'
  | 'guardrail'
  | 'human'
  | 'orchestrator'
  | 'supervisor'
  | 'blackboard'
  | 'mcp';

export interface GNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: Record<string, any>;
  /** Узел нельзя удалить и редактировать (задан уровнем). */
  locked?: boolean;
}

export interface GEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface Graph {
  nodes: GNode[];
  edges: GEdge[];
}

/** Рёбра-«подключения» (инструмент к агенту, команда, передача) — не поток данных, а вызовы. */
export const ATTACH_HANDLES = ['attach', 'team', 'handoff'] as const;

export function isAttachEdge(e: GEdge): boolean {
  return ATTACH_HANDLES.includes((e.sourceHandle ?? '') as (typeof ATTACH_HANDLES)[number]);
}

export type TraceKind =
  | 'node'
  | 'llm'
  | 'tool'
  | 'thought'
  | 'route'
  | 'gate'
  | 'guard'
  | 'human'
  | 'handoff'
  | 'delegate'
  | 'mcp'
  | 'memory'
  | 'retrieve'
  | 'merge'
  | 'output'
  | 'error'
  | 'info';

export interface TraceEvent {
  kind: TraceKind;
  text: string;
  nodeId?: string;
  agent?: string;
  tokens?: number;
  cost?: number;
  model?: ModelName;
  tool?: string;
  args?: Record<string, string>;
  risky?: boolean;
  meta?: Partial<LLMMeta> & { hallucinated?: boolean; ok?: boolean; specialty?: string };
}

export interface Session {
  memory: Record<string, string[]>;
}

export interface Env {
  lang: Lang;
  seed: number;
  callIndex: number;
  trace: TraceEvent[];
  session: Session;
  human?: 'approve' | 'reject';
  nodeId?: string;
  /** Параметры, которые уровень навязывает всем вызовам LLM. */
  force?: { temperature?: number };
}

export interface Metrics {
  tokens: number;
  cost: number;
  llmCalls: number;
  toolCalls: number;
}
