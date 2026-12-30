import { transform } from 'sucrase';
import { PYTHON_PRELUDE, callByName, compileJs, makeApi } from '../engine/api';
import type { Solution } from '../engine/runner';
import type { Env } from '../engine/types';

/** TypeScript → JavaScript: только снятие типов (sucrase), без проверки типов. */
export function stripTypes(code: string): string {
  try {
    return transform(code, { transforms: ['typescript'], disableESTransforms: true }).code;
  } catch (e) {
    throw new Error(`Синтаксическая ошибка / Syntax error: ${(e as Error).message}`, { cause: e });
  }
}

/** Решение на TS/JS: код компилируется один раз, API привязывается к окружению текущего теста. */
export function jsSolution(code: string): Solution {
  let current: Env | undefined;
  const api = makeApi(() => {
    if (!current) throw new Error('API доступно только внутри solve()');
    return current;
  });
  const solve = compileJs(stripTypes(code), api);
  return {
    kind: 'fn',
    run: (input, env) => {
      current = env;
      return String(solve(input) ?? '');
    },
  };
}

/** Минимальный интерфейс Pyodide, который нам нужен. */
export interface PyodideLike {
  registerJsModule(name: string, module: object): void;
  runPython(code: string, options?: { globals?: unknown }): unknown;
  toPy(obj: unknown): { get(name: string): unknown; destroy?: () => void };
  setStdout(options: { batched: (s: string) => void }): void;
}

export function pySolution(py: PyodideLike, code: string): Solution {
  let current: Env | undefined;
  const api = makeApi(() => {
    if (!current) throw new Error('API is only available inside solve()');
    return current;
  });
  py.registerJsModule('agent_api', {
    call: (name: string, json: string) => JSON.stringify(callByName(api, name, JSON.parse(json)) ?? null),
  });
  py.setStdout({ batched: (s: string) => current && api.log(s) });
  const ns = py.toPy({});
  py.runPython(PYTHON_PRELUDE, { globals: ns });
  py.runPython(code, { globals: ns });
  const solve = ns.get('solve') as ((input: string) => unknown) | undefined;
  if (typeof solve !== 'function') throw new Error('Определите функцию solve(input) / Define function solve(input)');
  return {
    kind: 'fn',
    run: (input, env) => {
      current = env;
      return String(solve(input) ?? '');
    },
  };
}

/** Короткое сообщение из длинного трейсбэка Python. */
export function shortPythonError(message: string): string {
  const lines = message.trim().split('\n');
  const fileLine = [...lines].reverse().find((l) => l.includes('File "<exec>"'));
  const last = lines[lines.length - 1];
  return fileLine ? `${last}\n${fileLine.trim()}` : last;
}
