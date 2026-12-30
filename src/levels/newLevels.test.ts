import { describe, expect, it } from 'vitest';
import { CONTEXT_TASKS, gradeContext } from './contextEngLogic';
import { LEVELS } from './index';
import { simulateHarness } from './longrunLogic';
import { RECAPS } from './recaps';
import { gradeSkills, routeRequests } from './skillsLogic';
import { PARTS } from './systemMap';
import { TUNING_QUESTIONS, tuningStars } from './tuningQuiz';

describe('новые уровни: порядок и ссылки', () => {
  it('«Карта» — первый уровень, новые уровни стоят на своих местах', () => {
    const ids = LEVELS.map((l) => l.id);
    expect(ids[0]).toBe('overview');
    expect(ids.indexOf('tuning')).toBe(ids.indexOf('l18') + 1);
    expect(ids.indexOf('contextEng')).toBe(ids.indexOf('tuning') + 1);
    expect(ids.indexOf('skills')).toBe(ids.indexOf('l28') + 1);
    expect(ids.indexOf('longrun')).toBe(ids.indexOf('skills') + 1);
  });

  it('каждая часть схемы ссылается на существующие уровни', () => {
    const ids = new Set(LEVELS.map((l) => l.id));
    for (const p of PARTS) for (const id of p.levels) expect(ids.has(id), `${p.id} → ${id}`).toBe(true);
  });

  it('у каждого модуля 0–5 есть итог с тремя вопросами', () => {
    expect(RECAPS.map((r) => r.module)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const r of RECAPS) {
      expect(r.questions).toHaveLength(3);
      for (const q of r.questions) expect(q.answer).toBeLessThan(q.options.length);
    }
  });
});

describe('Промпт, RAG или дообучение', () => {
  it('эталон — 3 звезды, мало правильных — не пройдено', () => {
    expect(tuningStars(TUNING_QUESTIONS.length)).toBe(3);
    expect(tuningStars(3)).toBe(0);
  });
  it('дообучение — ответ только в одной ситуации', () => {
    expect(TUNING_QUESTIONS.filter((q) => q.answer === 3)).toHaveLength(1);
  });
});

describe('Инженерия контекста', () => {
  it('минимальные наборы проходят на 3 звезды', () => {
    expect(gradeContext(CONTEXT_TASKS.map((t) => t.minimal))).toMatchObject({ passed: true, stars: 3 });
  });
  it('полная история не помещается в окно', () => {
    const sel = CONTEXT_TASKS.map((t) => t.minimal);
    sel[0] = ['system', 'question', 'historyFull', 'toolsNeeded'];
    expect(gradeContext(sel).results[0].problem).toBe('over-budget');
  });
  it('без сводки агент не знает номер задачи', () => {
    const sel = CONTEXT_TASKS.map((t) => t.minimal);
    sel[2] = ['system', 'question', 'historyLast', 'toolsNeeded'];
    const r = gradeContext(sel).results[2];
    expect(r.problem).toBe('missing');
    expect(r.missing).toContain('facts');
  });
  it('лишний блок в пределах бюджета — 2 звезды', () => {
    const sel = CONTEXT_TASKS.map((t) => t.minimal);
    sel[1] = [...sel[1], 'historyLast'];
    expect(gradeContext(sel)).toMatchObject({ passed: true, stars: 2 });
  });
});

describe('Навыки агента', () => {
  it('точные описания маршрутизируют все запросы', () => {
    expect(gradeSkills([2, 1, 2], 1)).toMatchObject({ passed: true, stars: 3 });
  });
  it('размытое описание перехватывает чужие запросы', () => {
    const routes = routeRequests([0, 1, 2]);
    expect(routes.find((r) => r.request === 'r2')?.problem).toBe('ambiguous');
  });
  it('слишком узкое описание пропускает запрос', () => {
    expect(routeRequests([1, 1, 2]).find((r) => r.request === 'r4')?.problem).toBe('none');
  });
});

describe('Долгая задача: смены агентов', () => {
  const base = { progress: true, planner: true, evaluator: true, parallel: false };
  it('план + файл прогресса + оценщик — успех за 4 смены', () => {
    const r = simulateHarness(base);
    expect(r.outcome).toBe('success');
    expect(r.sessions).toHaveLength(4);
  });
  it('без файла прогресса — переделывает одно и то же', () => {
    expect(simulateHarness({ ...base, progress: false }).outcome).toBe('loop');
  });
  it('без плана — объявляет готовность раньше времени', () => {
    expect(simulateHarness({ ...base, planner: false }).outcome).toBe('premature');
  });
  it('без оценщика — ошибка остаётся незамеченной', () => {
    expect(simulateHarness({ ...base, evaluator: false }).outcome).toBe('hidden-bug');
  });
  it('шесть агентов без общего плана мешают друг другу', () => {
    expect(simulateHarness({ ...base, parallel: true }).outcome).toBe('conflict');
  });
});
