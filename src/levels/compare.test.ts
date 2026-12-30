import { describe, expect, it } from 'vitest';
import { runLevel } from '../engine/runner';
import { levelById } from './index';
import { resolve } from './types';

describe.each(['ru', 'en'] as const)('сравнение с базовым решением (%s)', (lang) => {
  const run = (id: string, which: 'baseline' | 'reference') => {
    const level = levelById(id)!;
    const g = which === 'baseline' ? level.baseline!.graph : level.reference!.graph!;
    return runLevel(level, { kind: 'graph', graph: resolve(g, lang) }, lang);
  };

  it('«Простое лучше сложного»: агент на всё проходит тесты, но стоит минимум в 10 раз дороже', () => {
    const base = run('simple', 'baseline');
    const ref = run('simple', 'reference');
    expect(base.passed).toBe(true);
    expect(base.stars).toBe(1);
    expect(ref.stars).toBe(3);
    expect(ref.totals.cost * 10).toBeLessThan(base.totals.cost);
  });

  it('«Команда или одиночка»: команда проходит тесты на 2 звезды, одиночный агент дешевле', () => {
    const base = run('teamcost', 'baseline');
    const ref = run('teamcost', 'reference');
    expect(base.passed).toBe(true);
    expect(base.stars).toBe(2);
    expect(ref.stars).toBe(3);
    expect(ref.totals.cost).toBeLessThan(base.totals.cost);
    expect(ref.totals.llmCalls).toBeLessThan(base.totals.llmCalls);
  });

  it('у всех уровней с baseline он корректный граф с входом и выходом', () => {
    for (const id of ['simple', 'teamcost']) {
      const g = resolve(levelById(id)!.baseline!.graph, lang);
      expect(g.nodes.some((n) => n.type === 'input')).toBe(true);
      expect(g.nodes.some((n) => n.type === 'output')).toBe(true);
    }
  });
});
