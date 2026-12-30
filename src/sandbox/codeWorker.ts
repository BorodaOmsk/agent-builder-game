/// <reference lib="webworker" />
/**
 * Web Worker для кода игрока. Нет доступа к DOM и к состоянию игры;
 * при зависании главный поток останавливает воркер по таймауту.
 */
import { runLevel } from '../engine/runner';
import { levelById } from '../levels';
import { sandboxLevel } from '../levels/sandbox';
import type { RunRequest, WorkerMessage } from './protocol';
import { createLockdown } from './lockdown';
import { PYODIDE_URL } from './protocol';
import { jsSolution, pySolution, shortPythonError, type PyodideLike } from './solutions';

let pyodidePromise: Promise<PyodideLike> | undefined;
const lockdown = createLockdown(self);

function post(msg: WorkerMessage) {
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg);
}

async function getPyodide(): Promise<PyodideLike> {
  pyodidePromise ??= (async () => {
    const mod = await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`);
    return (await mod.loadPyodide({ indexURL: PYODIDE_URL })) as PyodideLike;
  })();
  return pyodidePromise;
}

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const msg = e.data;
  if (msg.type !== 'run') return;
  try {
    const level = msg.levelId === 'sandbox' && msg.sandbox ? sandboxLevel(msg.sandbox) : levelById(msg.levelId);
    if (!level) throw new Error(`Unknown level ${msg.levelId}`);
    let solution;
    if (msg.language === 'python') {
      post({ type: 'status', id: msg.id, status: 'loading-python' });
      // Загрузчику Pyodide нужна сеть (CDN): открываем её только на время загрузки.
      lockdown.unlock();
      const py = await getPyodide();
      lockdown.lock();
      try {
        solution = pySolution(py, msg.code);
      } catch (err) {
        throw new Error(shortPythonError(String((err as Error).message ?? err)), { cause: err });
      }
    } else {
      lockdown.lock();
      solution = jsSolution(msg.code);
    }
    post({ type: 'status', id: msg.id, status: 'started' });
    const result = runLevel(level, solution, msg.lang);
    for (const c of result.cases) if (c.error && msg.language === 'python') c.error = shortPythonError(c.error);
    post({ type: 'result', id: msg.id, result });
  } catch (err) {
    post({ type: 'error', id: msg.id, message: (err as Error).message ?? String(err) });
  }
};
