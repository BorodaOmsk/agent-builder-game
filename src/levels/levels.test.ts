import { describe, expect, it } from 'vitest';
import { runLevel } from '../engine/runner';
import { validateGraph } from '../engine/validate';
import { LEVELS, validateLevels } from './index';
import { resolve } from './types';

const LANGS = ['ru', 'en'] as const;

describe('описания уровней', () => {
  it('35 уровней, все поля заполнены на двух языках', () => {
    expect(LEVELS).toHaveLength(35);
    expect(validateLevels()).toEqual([]);
  });
});

describe.each(LANGS)('эталонные решения (%s)', (lang) => {
  for (const level of LEVELS.filter((l) => l.kind !== 'widget')) {
    it(`${level.id} ${typeof level.title === 'string' ? level.title : level.title.ru}: эталон проходит на 3 звезды`, () => {
      const solution =
        level.kind === 'prompt'
          ? ({ kind: 'prompt', prompt: resolve(level.reference!.prompt!, lang) } as const)
          : ({ kind: 'graph', graph: resolve(level.reference!.graph!, lang) } as const);
      if (solution.kind === 'graph') expect(validateGraph(solution.graph, lang)).toEqual([]);
      const res = runLevel(level, solution, lang);
      const failed = res.cases.filter((c) => !c.passed).map((c) => ({ id: c.id, out: c.output, err: c.error, checks: c.checks.filter((x) => !x.ok) }));
      expect(failed).toEqual([]);
      expect({ stars: res.stars, totals: res.totals }).toMatchObject({ stars: 3 });
    });

    it(`${level.id}: начальное и наивное решения не проходят`, () => {
      const candidates = [
        level.kind === 'prompt' ? level.prompt?.initial : level.graph?.initial,
        level.kind === 'prompt' ? level.naive?.prompt : level.naive?.graph,
      ].filter(Boolean);
      for (const c of candidates) {
        const solution = level.kind === 'prompt' ? ({ kind: 'prompt', prompt: resolve(c as any, lang) } as const) : ({ kind: 'graph', graph: resolve(c as any, lang) } as const);
        expect(runLevel(level, solution as any, lang).passed).toBe(false);
      }
    });
  }
});
