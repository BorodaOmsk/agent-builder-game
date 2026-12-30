import type { Lang } from '../core/types';
import type { Graph } from '../engine/types';
import { exportLangGraph } from './langgraphExport';
import { exportOpenAI } from './openaiExport';

export type ExportTarget = 'openai' | 'langgraph';

export const EXPORT_TARGETS: ExportTarget[] = ['openai', 'langgraph'];

export const EXPORT_FILE = 'agent_system.py';

export const REQUIREMENTS: Record<ExportTarget, string> = {
  openai: 'pip install openai',
  langgraph: 'pip install langgraph langchain-openai',
};

export function exportCode(graph: Graph, target: ExportTarget, ui: Lang = 'ru'): string {
  return target === 'langgraph' ? exportLangGraph(graph, ui) : exportOpenAI(graph, ui);
}
