import { describe, expect, it } from 'vitest';
import { levelById } from './index';
import { resolve } from './types';

describe('обучающий уровень «первый граф»', () => {
  const level = levelById('tut')!;
  const steps = level.tutorial!;

  it('на пустом поле не выполнен ни один шаг, кроме тех, что зависят от запуска', () => {
    const initial = resolve(level.graph!.initial, 'ru');
    expect(steps.map((s) => s.done(initial, { ran: false, passed: false }))).toEqual([false, false, false, false, false, false]);
  });

  it('эталонное решение отмечает все шаги', () => {
    const ref = resolve(level.reference!.graph!, 'ru');
    expect(steps.every((s) => s.done(ref, { ran: true, passed: true }))).toBe(true);
  });

  it('шаги идут по порядку: добавление, две связи, роль, запуск, результат', () => {
    expect(steps.map((s) => s.id)).toEqual(['add', 'link-in', 'link-out', 'role', 'run', 'pass']);
  });

  it('блок из палитры сразу получает рабочий промпт', () => {
    const defaults = resolve(level.graph!.nodeDefaults!, 'ru');
    expect(String(defaults.llm?.prompt)).toContain('{{input}}');
  });
});
