/**
 * Уровень «Навыки агента»: агент видит только короткие описания навыков и загружает полный текст навыка,
 * когда запрос подходит под описание. Игрок выбирает описания так, чтобы каждый запрос попал в свой навык.
 */
import type { L10n } from '../core/types';

const s = (ru: string, en: string): L10n => ({ ru, en });

/** Калькулятор: 8 процедур по 250 токенов против описаний навыков по 25 токенов. */
export const SKILL_CALC = { procedures: 8, procedureTokens: 250, descriptionTokens: 25, pricePerToken: 0.1 };

export function tokensPerRequest(mode: 'prompt' | 'skills'): number {
  const { procedures, procedureTokens, descriptionTokens } = SKILL_CALC;
  return mode === 'prompt' ? procedures * procedureTokens : procedures * descriptionTokens + procedureTokens;
}

export interface SkillOption {
  text: L10n;
  /** Какие запросы подходят под это описание (так их «прочтёт» агент). */
  covers: string[];
}

export interface Skill {
  id: string;
  name: L10n;
  options: SkillOption[];
}

export interface SkillRequest {
  id: string;
  text: L10n;
  skill: string;
}

export const SKILL_REQUESTS: SkillRequest[] = [
  { id: 'r1', text: s('«Верните деньги за подписку, я ей не пользуюсь»', '"Refund my subscription, I do not use it"'), skill: 'refund' },
  { id: 'r2', text: s('«Нужен доступ к Confluence для нового сотрудника»', '"A new employee needs access to Confluence"'), skill: 'access' },
  { id: 'r3', text: s('«У всего офиса не работает почта»', '"Email is down for the whole office"'), skill: 'incident' },
  { id: 'r4', text: s('«С карты дважды списали оплату»', '"My card was charged twice"'), skill: 'refund' },
];

export const SKILLS: Skill[] = [
  {
    id: 'refund',
    name: s('Навык «Возврат денег»', 'Skill "Refunds"'),
    options: [
      { text: s('Помогает клиентам', 'Helps customers'), covers: ['r1', 'r2', 'r3', 'r4'] },
      { text: s('Деньги', 'Money'), covers: ['r1'] },
      {
        text: s('Возврат оплаты и повторные списания: когда клиент просит вернуть деньги или видит двойное списание', 'Refunds and duplicate charges: when a customer asks for money back or sees a double charge'),
        covers: ['r1', 'r4'],
      },
    ],
  },
  {
    id: 'access',
    name: s('Навык «Выдача доступа»', 'Skill "Access"'),
    options: [
      { text: s('Работа с системами', 'Working with systems'), covers: ['r2', 'r3'] },
      {
        text: s('Доступ к системам и учётные записи: когда нужно выдать или расширить доступ сотруднику', 'System access and accounts: when an employee needs access granted or extended'),
        covers: ['r2'],
      },
      { text: s('Пароль', 'Password'), covers: [] },
    ],
  },
  {
    id: 'incident',
    name: s('Навык «Массовый сбой»', 'Skill "Major incident"'),
    options: [
      { text: s('Проблемы', 'Problems'), covers: ['r1', 'r2', 'r3', 'r4'] },
      { text: s('Сбой у одного пользователя', 'A failure for one user'), covers: [] },
      {
        text: s('Массовый сбой: сервис не работает у многих пользователей сразу, приоритет P1', 'Major incident: a service is down for many users at once, priority P1'),
        covers: ['r3'],
      },
    ],
  },
];

export type RouteProblem = 'none' | 'ambiguous' | 'wrong';

export interface RouteResult {
  request: string;
  loaded: string[];
  ok: boolean;
  problem?: RouteProblem;
}

/** choice[i] — индекс выбранного описания для SKILLS[i]. */
export function routeRequests(choice: (number | undefined)[]): RouteResult[] {
  return SKILL_REQUESTS.map((r) => {
    const loaded = SKILLS.filter((sk, i) => choice[i] !== undefined && sk.options[choice[i]!].covers.includes(r.id)).map((sk) => sk.id);
    if (loaded.length === 0) return { request: r.id, loaded, ok: false, problem: 'none' };
    if (loaded.length > 1) return { request: r.id, loaded, ok: false, problem: 'ambiguous' };
    if (loaded[0] !== r.skill) return { request: r.id, loaded, ok: false, problem: 'wrong' };
    return { request: r.id, loaded, ok: true };
  });
}

/** Звёзды зависят от числа попыток: с первой — 3, со второй — 2, дальше — 1. */
export function gradeSkills(choice: (number | undefined)[], attempt: number): { passed: boolean; stars: number; routes: RouteResult[] } {
  const routes = routeRequests(choice);
  const passed = routes.every((r) => r.ok);
  return { passed, stars: passed ? Math.max(1, 4 - attempt) : 0, routes };
}
