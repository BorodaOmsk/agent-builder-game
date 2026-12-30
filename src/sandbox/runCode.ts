import type { Lang } from '../core/types';
import type { LevelResult } from '../engine/runner';
import type { SandboxSpec } from '../levels/sandbox';
import type { CodeLanguage, RunRequest, WorkerMessage } from './protocol';

const RUN_TIMEOUT_MS = { js: 5000, python: 15000 };
const LOAD_TIMEOUT_MS = 120000;

let worker: Worker | undefined;
let seq = 0;

function getWorker(): Worker {
  worker ??= new Worker(new URL('./codeWorker.ts', import.meta.url), { type: 'module' });
  return worker;
}

function killWorker() {
  worker?.terminate();
  worker = undefined;
}

export interface RunCodeOptions {
  levelId: string;
  sandbox?: SandboxSpec;
  code: string;
  language: CodeLanguage;
  lang: Lang;
  onStatus?: (s: 'loading-python' | 'started') => void;
}

/** Запуск кода игрока в Web Worker с таймаутом. */
export function runCode(opts: RunCodeOptions): Promise<LevelResult> {
  const w = getWorker();
  const id = ++seq;
  return new Promise((resolve, reject) => {
    let timer = setTimeout(() => fail(new Error('timeout-load')), opts.language === 'python' ? LOAD_TIMEOUT_MS : RUN_TIMEOUT_MS.js);
    const cleanup = () => {
      clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    };
    const fail = (err: Error) => {
      cleanup();
      killWorker(); // зависший код останавливаем вместе с воркером
      reject(err);
    };
    const onError = (e: ErrorEvent) => fail(new Error(e.message || 'Worker error'));
    const onMessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.id !== id) return;
      if (m.type === 'status') {
        opts.onStatus?.(m.status);
        if (m.status === 'started') {
          clearTimeout(timer);
          timer = setTimeout(() => fail(new Error('timeout')), RUN_TIMEOUT_MS[opts.language]);
        }
      } else if (m.type === 'result') {
        cleanup();
        resolve(m.result);
      } else {
        cleanup();
        reject(new Error(m.message));
      }
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    const req: RunRequest = { type: 'run', id, levelId: opts.levelId, sandbox: opts.sandbox, code: opts.code, language: opts.language, lang: opts.lang };
    w.postMessage(req);
  });
}
