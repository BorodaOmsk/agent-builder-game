/**
 * Уровень «Долгая задача: смены агентов». Задача из 6 разделов не помещается в одну сессию:
 * за смену агент успевает 2 раздела, а каждая новая смена начинается без памяти.
 * Игрок настраивает «обвязку» (harness) и смотрит, как проходят смены.
 * По мотивам Anthropic: Effective harnesses for long-running agents; Harness design for long-running apps.
 */
import type { L10n } from '../core/types';

const s = (ru: string, en: string): L10n => ({ ru, en });

export const LR_STEPS = 6;
export const LR_CAPACITY = 2;
export const LR_MAX_SESSIONS = 8;
/** Раздел, в котором исполнитель с первой попытки делает ошибку (например, битые ссылки). */
export const LR_BUGGY_STEP = 4;
export const LR_SESSION_COST = 100;
export const LR_REVIEW_COST = 15;

export interface HarnessConfig {
  progress: boolean;
  planner: boolean;
  evaluator: boolean;
  parallel: boolean;
}

export const HARNESS_OPTIONS: { key: keyof HarnessConfig; label: L10n; hint: L10n }[] = [
  {
    key: 'planner',
    label: s('Планировщик: в начале разбить задачу на список шагов', 'Planner: split the task into a list of steps at the start'),
    hint: s('Без списка агент не знает, сколько всего работы, и легко объявляет «готово» раньше времени.', 'Without a list the agent does not know how much work there is and easily declares "done" too early.'),
  },
  {
    key: 'progress',
    label: s('Файл прогресса: в конце смены записать, что сделано и что дальше', 'Progress file: at the end of a shift write down what is done and what is next'),
    hint: s('Как записка между сменами. Без неё каждая смена начинает с нуля.', 'Like a note between shifts. Without it every shift starts from scratch.'),
  },
  {
    key: 'evaluator',
    label: s('Оценщик: проверять каждый готовый раздел', 'Evaluator: check every finished section'),
    hint: s('Отдельная проверка стоит денег, но ловит ошибки, которые исполнитель не замечает.', 'A separate check costs money but catches errors the worker does not notice.'),
  },
  {
    key: 'parallel',
    label: s('Шесть агентов сразу, каждый на свой раздел, без общего плана', 'Six agents at once, one per section, with no shared plan'),
    hint: s('Звучит быстро. Но разделы ссылаются друг на друга и делят общее оглавление.', 'Sounds fast. But the sections link to each other and share a common table of contents.'),
  },
];

export type LrEvent =
  | { kind: 'start'; known: number[] }
  | { kind: 'do'; step: number; bug: boolean }
  | { kind: 'review-fail'; step: number }
  | { kind: 'fix'; step: number }
  | { kind: 'declare-done' }
  | { kind: 'conflict' };

export type LrOutcome = 'success' | 'premature' | 'loop' | 'hidden-bug' | 'conflict';

export interface LrResult {
  outcome: LrOutcome;
  sessions: LrEvent[][];
  cost: number;
  done: number[];
}

export function simulateHarness(cfg: HarnessConfig): LrResult {
  if (cfg.parallel) {
    return { outcome: 'conflict', sessions: [[{ kind: 'start', known: [] }, { kind: 'conflict' }]], cost: LR_SESSION_COST * LR_STEPS, done: [] };
  }
  const done = new Set<number>();
  const bugs = new Set<number>();
  const toFix = new Set<number>();
  const sessions: LrEvent[][] = [];
  let cost = 0;
  for (let n = 0; n < LR_MAX_SESSIONS; n++) {
    // Файл прогресса честно помечает возвращённые оценщиком разделы как ещё не готовые.
    const known = cfg.progress ? [...done].filter((x) => !toFix.has(x)).sort((a, b) => a - b) : [];
    const log: LrEvent[] = [{ kind: 'start', known }];
    cost += LR_SESSION_COST;
    let slots = LR_CAPACITY;
    // Сначала исправить то, что оценщик вернул в прошлой смене (о возврате знает только файл прогресса).
    for (const step of [...toFix]) {
      if (!slots || !cfg.progress) break;
      toFix.delete(step);
      bugs.delete(step);
      log.push({ kind: 'fix', step });
      slots--;
    }
    // Затем следующие разделы, о которых агент знает, что они не сделаны.
    for (let step = 1; step <= LR_STEPS && slots > 0; step++) {
      if (known.includes(step) || toFix.has(step)) continue;
      if (!cfg.progress && log.some((e) => e.kind === 'do' && e.step === step)) continue;
      const firstTime = !done.has(step);
      const bug = step === LR_BUGGY_STEP && firstTime;
      done.add(step);
      if (bug) bugs.add(step);
      log.push({ kind: 'do', step, bug });
      slots--;
      if (cfg.evaluator) {
        cost += LR_REVIEW_COST;
        if (bugs.has(step)) {
          toFix.add(step);
          log.push({ kind: 'review-fail', step });
        }
      }
    }
    sessions.push(log);
    // Без плана агент не знает объёма и объявляет готовность, увидев «достаточно» сделанного.
    if (!cfg.planner && done.size >= 3) {
      log.push({ kind: 'declare-done' });
      return { outcome: 'premature', sessions, cost, done: [...done] };
    }
    if (cfg.planner && done.size === LR_STEPS && toFix.size === 0) {
      log.push({ kind: 'declare-done' });
      return { outcome: bugs.size ? 'hidden-bug' : 'success', sessions, cost, done: [...done] };
    }
  }
  return { outcome: 'loop', sessions, cost, done: [...done] };
}
