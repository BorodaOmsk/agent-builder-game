/**
 * Ограничение глобальных объектов воркера на время выполнения кода игрока.
 *
 * Затенение имён внутри `new Function` обходится через `(function(){}).constructor('return globalThis')()`,
 * поэтому сетевые API убираются с самого глобального объекта воркера. Это защита от случайных обращений,
 * но не полноценная песочница: динамический `import()` по URL остаётся доступным, а настоящая изоляция
 * потребовала бы заголовков CSP, которые статический хостинг (GitHub Pages) не позволяет задать.
 */
export const BLOCKED_GLOBALS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'BroadcastChannel', 'Worker', 'SharedWorker'] as const;

export interface Lockdown {
  /** Прячет сетевые API: код игрока их больше не увидит. */
  lock(): void;
  /** Возвращает исходные значения (нужно загрузчику Pyodide). */
  unlock(): void;
  readonly locked: boolean;
}

export function createLockdown(scope: object): Lockdown {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  let locked = false;
  return {
    get locked() {
      return locked;
    },
    lock() {
      if (locked) return;
      for (const name of BLOCKED_GLOBALS) {
        if (!(name in scope)) continue;
        // Запоминаем собственное свойство (если было), иначе свойство берётся из прототипа и достаточно его затенить.
        saved.set(name, Object.getOwnPropertyDescriptor(scope, name));
        Object.defineProperty(scope, name, { value: undefined, configurable: true, writable: true, enumerable: false });
      }
      locked = true;
    },
    unlock() {
      if (!locked) return;
      for (const [name, desc] of saved) {
        if (desc) Object.defineProperty(scope, name, desc);
        else delete (scope as Record<string, unknown>)[name];
      }
      saved.clear();
      locked = false;
    },
  };
}
