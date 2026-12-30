import { describe, expect, it } from 'vitest';
import { compileJs, makeApi } from '../engine/api';
import { runLevel } from '../engine/runner';
import type { Env } from '../engine/types';
import { LEVELS } from '../levels';
import { resolve } from '../levels/types';
import { jsSolution } from '../sandbox/solutions';
import { generateCode } from './codegen';

const graphLevels = LEVELS.filter((l) => l.kind === 'graph');

describe.each(['ru', 'en'] as const)('генерация кода (%s)', (lang) => {
  for (const level of graphLevels) {
    it(`${level.id}: JS из эталонного графа даёт те же ответы и проходит уровень`, () => {
      const graph = resolve(level.reference!.graph!, lang);
      const code = generateCode(graph, 'js', lang);
      const byGraph = runLevel(level, { kind: 'graph', graph }, lang);
      const byCode = runLevel(level, jsSolution(code), lang);
      expect(byCode.cases.map((c) => c.output)).toEqual(byGraph.cases.map((c) => c.output));
      expect(byCode.passed).toBe(true);
    });

    it(`${level.id}: Python-код содержит solve и вызовы API`, () => {
      const code = generateCode(resolve(level.reference!.graph!, lang), 'python', lang);
      expect(code).toContain('def solve(input):');
      expect(code).toMatch(/return /);
      expect(code).not.toMatch(/\bconst |\bnull\b|\btrue\b|;$/m);
    });
  }
});

describe('ручной код игрока', () => {
  const l15 = LEVELS.find((l) => l.id === 'l15')!;
  it('уровень 15 (ReAct) решается кодом на TypeScript', () => {
    const code = `function solve(input: string): string {
  const cfg = { tools: ['get_oncall', 'assign_issue'], maxSteps: 4 };
  return agent(input, cfg);
}`;
    expect(runLevel(l15, jsSolution(code), 'ru').passed).toBe(true);
  });
  it('без get_oncall — не проходит', () => {
    expect(runLevel(l15, jsSolution(`function solve(input) { return agent(input, { tools: ['assign_issue'], maxSteps: 4 }); }`), 'en').passed).toBe(false);
  });
  it('исключение в коде — ошибка теста, а не падение игры', () => {
    const r = runLevel(l15, jsSolution(`function solve() { throw new Error('boom'); }`), 'ru');
    expect(r.passed).toBe(false);
    expect(r.cases[0].error).toBe('boom');
  });
});

describe('песочница JS', () => {
  it('код без solve — понятная ошибка', () => {
    expect(() => compileJs('const x = 1;', makeApi(() => ({}) as Env))).toThrow(/solve/);
  });
  it('глобальные объекты браузера недоступны', () => {
    const solve = compileJs('function solve() { return String(typeof fetch) + String(typeof globalThis); }', makeApi(() => ({}) as Env));
    expect(solve('')).toBe('undefinedundefined');
  });
});
