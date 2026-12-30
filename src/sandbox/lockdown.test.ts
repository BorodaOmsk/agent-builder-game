import { describe, expect, it } from 'vitest';
import { BLOCKED_GLOBALS, createLockdown } from './lockdown';

/** Глобальный объект воркера: сетевые API лежат на прототипе, а не на самом объекте. */
function fakeScope() {
  const proto: Record<string, unknown> = {};
  for (const n of BLOCKED_GLOBALS) proto[n] = () => `real ${n}`;
  const scope = Object.create(proto) as Record<string, unknown>;
  scope.postMessage = () => 'ok';
  return scope;
}

describe('ограничение глобальных объектов воркера', () => {
  it('прячет сетевые API, даже если они определены на прототипе', () => {
    const scope = fakeScope();
    const lock = createLockdown(scope);
    lock.lock();
    for (const n of BLOCKED_GLOBALS) expect(scope[n], n).toBeUndefined();
    expect(typeof scope.postMessage).toBe('function');
  });

  it('обход через Function-конструктор не находит fetch', () => {
    const scope = fakeScope();
    createLockdown(scope).lock();
    const get = new Function('g', 'return typeof g.fetch');
    expect(get(scope)).toBe('undefined');
  });

  it('unlock возвращает исходные значения', () => {
    const scope = fakeScope();
    const lock = createLockdown(scope);
    lock.lock();
    lock.unlock();
    expect(typeof scope.fetch).toBe('function');
    expect(lock.locked).toBe(false);
  });

  it('повторные lock/unlock безопасны', () => {
    const scope = fakeScope();
    const lock = createLockdown(scope);
    lock.unlock();
    lock.lock();
    lock.lock();
    lock.unlock();
    lock.unlock();
    expect(typeof scope.WebSocket).toBe('function');
  });
});
