import type { Lang } from '../core/types';
import type { LevelResult } from '../engine/runner';
import type { SandboxSpec } from '../levels/sandbox';

export type CodeLanguage = 'js' | 'python';

export interface RunRequest {
  type: 'run';
  id: number;
  levelId: string;
  sandbox?: SandboxSpec;
  code: string;
  language: CodeLanguage;
  lang: Lang;
}

export type WorkerMessage =
  | { type: 'status'; id: number; status: 'loading-python' | 'started' }
  | { type: 'result'; id: number; result: LevelResult }
  | { type: 'error'; id: number; message: string };

/** Адрес Pyodide. Для офлайна положите дистрибутив в public/pyodide/ и соберите с VITE_PYODIDE_URL=./pyodide/ */
export const PYODIDE_URL: string = (import.meta.env?.VITE_PYODIDE_URL as string | undefined) ?? 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
