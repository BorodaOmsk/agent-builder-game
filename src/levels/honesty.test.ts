/**
 * Регрессия по аудиту «честности» симуляции: разумные решения игрока обязаны проходить,
 * а проваливаться должны только решения, где реально не хватает нужной идеи.
 */
import { describe, expect, it } from 'vitest';
import { analyzePrompt, maskFieldNames } from '../core/features';
import { callMockLLM } from '../core/mockllm';
import { runLevel } from '../engine/runner';
import { graph } from './helpers';
import { levelById } from './index';

type Lang = 'ru' | 'en';
const P = (system: string, prompt: string, temperature = 0) => ({ system, prompt, temperature, model: 'large' as const });
const passes = (id: string, p: ReturnType<typeof P>, lang: Lang = 'ru') => runLevel(levelById(id)!, { kind: 'prompt', prompt: p }, lang).passed;

describe('уровень 6: роль и явные просьбы', () => {
  it.each([
    ['роль в system по-английски', P('You are a polite support agent.', 'Ответь клиенту на обращение:\n{{input}}')],
    ['роль внутри промпта', P('', 'Ты — вежливый сотрудник поддержки. Ответь клиенту на обращение:\n{{input}}')],
    ['явная просьба о приветствии и подписи', P('', 'Ответь клиенту на обращение. Начни с приветствия и закончи подписью службы поддержки:\n{{input}}')],
    ['просьба о вежливом тоне', P('', 'Ответь клиенту на обращение вежливо и официально:\n{{input}}')],
  ])('проходит: %s', (_n, p) => expect(passes('l06', p)).toBe(true));

  it('без роли и без просьб — не проходит', () => expect(passes('l06', P('', 'Ответь клиенту на обращение:\n{{input}}'))).toBe(false));
});

describe('уровень 7: правила — примерами или определениями', () => {
  const head = 'Определи приоритет обращения.';
  it.each([
    ['примеры со стрелкой', P('', `${head}\nОпечатка на кнопке → P3\nПочта лежит у всего офиса → P1\nНе открывается мой отчёт → P2\nОбращение: {{input}}`)],
    ['формат Вход/Выход', P('', `${head}\nВход: опечатка на кнопке\nВыход: P3\nВход: почта недоступна у всего офиса\nВыход: P1\nВход: не открывается мой отчёт\nВыход: P2\nВход: {{input}}\nВыход:`)],
    ['примеры через двоеточие', P('', `${head}\n"Опечатка на кнопке": P3\n"Почта лежит у всего офиса": P1\n"Мой отчёт не открывается": P2\n{{input}}`)],
    ['определения уровней словами', P('', `${head} P1 — сбой у многих пользователей сразу, P2 — проблема у одного, P3 — вопросы и косметика. Ответь только меткой.\n{{input}}`)],
  ])('проходит: %s', (_n, p) => expect(passes('l07', p)).toBe(true));

  it('одни названия меток без правил — не проходят', () => expect(passes('l07', P('', 'Определи приоритет обращения (P1, P2 или P3):\n{{input}}'))).toBe(false));
  it('неполные правила — не проходят', () => expect(passes('l07', P('', 'Верни P3 для опечаток и вопросов, P1 если сбой у всех, иначе P2:\n{{input}}'))).toBe(false));
});

describe('уровень 8: JSON', () => {
  it.each([
    ['пример схемы', P('', 'Верни JSON вида {"key": "...", "priority": "...", "component": "..."} для обращения:\n{{input}}')],
    ['требование в system-промпте', P('Отвечай только валидным JSON с полями key, priority, component.', 'Обращение:\n{{input}}')],
    ['просто перечисление полей', P('', 'Извлеки из обращения поля и верни JSON с полями key, priority, component:\n{{input}}')],
  ])('проходит: %s', (_n, p) => expect(passes('l08', p)).toBe(true));

  it('русские имена полей — это другая схема, программа ждёт английские', () => {
    expect(passes('l08', P('', 'Верни JSON с полями ключ, приоритет, компонент:\n{{input}}'))).toBe(false);
  });
});

describe('уровень 9: рассуждение', () => {
  it.each([
    ['в system-промпте', P('Рассуждай шаг за шагом.', 'Посчитай дедлайн по SLA. Итог в формате «Ответ: ЧЧ:ММ».\n{{input}}')],
    ['просьба показать вычисления', P('', 'Посчитай дедлайн по SLA. Сначала прибавь часы, потом минуты, запиши каждое действие. Итог: «Ответ: ЧЧ:ММ».\n{{input}}')],
    ['«по порядку»', P('', 'Посчитай дедлайн по SLA. Разбери задачу по порядку, затем итог «Ответ: ЧЧ:ММ».\n{{input}}')],
  ])('проходит: %s', (_n, p) => expect(passes('l09', p)).toBe(true));

  it('без рассуждения — не проходит', () => expect(passes('l09', P('', 'Посчитай дедлайн по SLA. Итог в формате «Ответ: ЧЧ:ММ».\n{{input}}'))).toBe(false));
});

describe('язык промпта не влияет на проверку', () => {
  const g = graph(
    [
      ['in', 'input', 0, 0],
      ['ex', 'llm', 200, 0, { prompt: 'Extract fields and return JSON with fields key, priority, category:\n{{input}}' }],
      ['reply', 'llm', 400, 0, { prompt: 'Write a reply to the customer using this data:\n{{input}}' }],
      ['out', 'output', 600, 0],
    ],
    [['in', 'ex'], ['ex', 'reply'], ['reply', 'out']],
  );
  it.each(['ru', 'en'] as const)('английские промпты проходят уровень 10 в интерфейсе %s', (lang) => {
    expect(runLevel(levelById('l10')!, { kind: 'graph', graph: g }, lang).passed).toBe(true);
  });
});

describe('устройство симуляции', () => {
  it('имена полей JSON не становятся задачей', () => {
    expect(analyzePrompt('', 'Верни JSON вида {"key": "...", "priority": "..."} для обращения').intents[0]).toBe('extract');
    expect(analyzePrompt('', 'Определи приоритет обращения').intents[0]).toBe('priority');
    expect(maskFieldNames('верни json с полями key, priority, component: ок')).not.toMatch(/priority/);
  });

  it('«везение» зависит от теста и номера вызова, а не от формулировки промпта', () => {
    const noisy = (prompt: string, i: number) =>
      callMockLLM({ prompt, input: 'Нет доступа', temperature: 1.2 }, { seed: 7, callIndex: i }).meta.noisy ?? false;
    const a = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => noisy('Классифицируй: access, bug, question', i));
    const b = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => noisy('Совсем другая формулировка: access, bug, question', i));
    expect(a).toEqual(b);
  });

  it('больше температура — шум только добавляется (монотонность)', () => {
    const count = (t: number) => Array.from({ length: 40 }, (_, i) => callMockLLM({ prompt: 'Классифицируй: access, bug', input: 'x', temperature: t }, { seed: 1, callIndex: i }).meta.noisy ? 1 : 0).reduce<number>((s, v) => s + v, 0);
    expect(count(0.5)).toBeLessThanOrEqual(count(1.0));
    expect(count(1.0)).toBeLessThanOrEqual(count(1.8));
    expect(count(0)).toBe(0);
  });

  it('язык ответа задаёт язык разговора, а не язык промпта', () => {
    const r = callMockLLM({ prompt: 'Write a reply to the customer:\n{{input}}', input: '{"key":"SUP-1"}', lang: 'ru' });
    expect(r.text).toMatch(/[а-яё]/i);
  });
});
