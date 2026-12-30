/**
 * Уровень «Инженерия контекста»: для каждой задачи игрок собирает контекст агента из блоков
 * так, чтобы в нём было всё нужное и он уложился в бюджет окна.
 */
import type { L10n } from '../core/types';

const s = (ru: string, en: string): L10n => ({ ru, en });

export const CONTEXT_BUDGET = 400;

export interface ContextItem {
  id: string;
  label: L10n;
  tokens: number;
  /** Какие «сведения» несёт блок. Полная версия покрывает то же, что краткая. */
  provides: string[];
}

export const CONTEXT_ITEMS: ContextItem[] = [
  { id: 'system', label: s('System-промпт: роль и правила', 'System prompt: role and rules'), tokens: 60, provides: ['rules'] },
  { id: 'question', label: s('Вопрос клиента', "The customer's question"), tokens: 30, provides: ['question'] },
  { id: 'historyFull', label: s('Вся история диалога (40 сообщений)', 'The whole dialog history (40 messages)'), tokens: 900, provides: ['facts', 'recent'] },
  { id: 'historySummary', label: s('Сводка диалога: номер задачи и имя клиента', 'Dialog summary: issue key and customer name'), tokens: 40, provides: ['facts'] },
  { id: 'historyLast', label: s('Последние 2 реплики', 'The last 2 messages'), tokens: 50, provides: ['recent'] },
  { id: 'kbAll', label: s('Вся база знаний (6 статей)', 'The whole knowledge base (6 articles)'), tokens: 700, provides: ['article'] },
  { id: 'kbTop', label: s('Одна найденная статья по теме (RAG)', 'One relevant article found by search (RAG)'), tokens: 80, provides: ['article'] },
  { id: 'toolsAll', label: s('Описания всех 25 инструментов', 'Descriptions of all 25 tools'), tokens: 600, provides: ['tools'] },
  { id: 'toolsNeeded', label: s('Описания 3 нужных инструментов', 'Descriptions of the 3 needed tools'), tokens: 90, provides: ['tools'] },
  { id: 'logs', label: s('Технические логи прошлых сессий', 'Technical logs of past sessions'), tokens: 400, provides: ['logs'] },
];

export interface ContextTask {
  id: string;
  request: L10n;
  needs: string[];
  /** Минимальный набор блоков: по нему ставится третья звезда. */
  minimal: string[];
}

export const CONTEXT_TASKS: ContextTask[] = [
  {
    id: 'status',
    request: s('«А что с моей задачей?» Номер задачи клиент называл в начале длинного разговора.', '"What about my issue?" The customer gave the issue key at the start of a long conversation.'),
    needs: ['rules', 'question', 'facts', 'tools'],
    minimal: ['system', 'question', 'historySummary', 'toolsNeeded'],
  },
  {
    id: 'password',
    request: s('«Как сбросить пароль?» Разговор только начался.', '"How do I reset my password?" The conversation has just started.'),
    needs: ['rules', 'question', 'article'],
    minimal: ['system', 'question', 'kbTop'],
  },
  {
    id: 'assign',
    request: s('«Да, назначьте её на дежурного». Клиент отвечает на ваш предыдущий вопрос о своей задаче.', '"Yes, assign it to the on-call engineer." The customer is replying to your previous question about their issue.'),
    needs: ['rules', 'question', 'facts', 'recent', 'tools'],
    minimal: ['system', 'question', 'historySummary', 'historyLast', 'toolsNeeded'],
  },
];

export type ContextProblem = 'over-budget' | 'missing';

export interface ContextTaskResult {
  ok: boolean;
  tokens: number;
  problem?: ContextProblem;
  missing: string[];
  minimal: boolean;
}

export function tokensOf(selected: string[]): number {
  return CONTEXT_ITEMS.filter((i) => selected.includes(i.id)).reduce((a, i) => a + i.tokens, 0);
}

export function gradeContextTask(task: ContextTask, selected: string[]): ContextTaskResult {
  const tokens = tokensOf(selected);
  const provided = new Set(CONTEXT_ITEMS.filter((i) => selected.includes(i.id)).flatMap((i) => i.provides));
  const missing = task.needs.filter((n) => !provided.has(n));
  const minimal = selected.length === task.minimal.length && task.minimal.every((id) => selected.includes(id));
  if (tokens > CONTEXT_BUDGET) return { ok: false, tokens, problem: 'over-budget', missing, minimal: false };
  if (missing.length) return { ok: false, tokens, problem: 'missing', missing, minimal: false };
  return { ok: true, tokens, missing, minimal };
}

/** Все задачи решены → уровень пройден; 3 звезды за минимальные наборы, 2 — если есть лишнее. */
export function gradeContext(selections: string[][]): { passed: boolean; stars: number; results: ContextTaskResult[] } {
  const results = CONTEXT_TASKS.map((t, i) => gradeContextTask(t, selections[i] ?? []));
  const passed = results.every((r) => r.ok);
  return { passed, stars: !passed ? 0 : results.every((r) => r.minimal) ? 3 : 2, results };
}

/** Что означает каждое «сведение», чтобы объяснить игроку, чего не хватило. */
export const NEED_LABELS: Record<string, L10n> = {
  rules: s('правила и роль', 'rules and role'),
  question: s('сам вопрос', 'the question itself'),
  facts: s('номер задачи из начала разговора', 'the issue key from the start of the conversation'),
  recent: s('о чём шла речь в последних репликах', 'what the last messages were about'),
  article: s('статья с инструкцией', 'an article with instructions'),
  tools: s('описания инструментов для действия в Jira', 'tool descriptions to act in Jira'),
};
