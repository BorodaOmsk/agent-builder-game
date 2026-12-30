import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Lang } from '../core/types';
import type { Graph } from '../engine/types';
import type { PromptCfg } from '../levels/types';
import type { SandboxSpec } from '../levels/sandbox';
import type { CodeLanguage } from '../sandbox/protocol';
import { initialLang } from '../i18n';

export interface LevelProgress {
  stars: number;
  completed: boolean;
}

export interface SavedSolution {
  graph?: Graph;
  prompt?: PromptCfg;
  code?: Partial<Record<CodeLanguage, string>>;
  codeLanguage?: CodeLanguage;
  hintsShown?: number;
  /** Сколько раз тесты запускались и не прошли (открывает «Показать решение» после 3). */
  failedRuns?: number;
  /** Игрок смотрел эталонное решение: за уровень засчитывается максимум 1 звезда. */
  solutionUsed?: boolean;
}

export interface ProgressState {
  lang: Lang;
  levels: Record<string, LevelProgress>;
  solutions: Record<string, SavedSolution>;
  unlockAll: boolean;
  sandbox?: SandboxSpec;
  /** Лучший результат теста «Итог модуля»: номер модуля → число правильных ответов. */
  recaps: Record<number, number>;
  setRecap: (module: number, correct: number) => void;
  setLang: (lang: Lang) => void;
  complete: (id: string, stars: number) => void;
  saveSolution: (id: string, patch: Partial<SavedSolution>) => void;
  clearSolution: (id: string) => void;
  recordFailedRun: (id: string) => void;
  markSolutionUsed: (id: string) => void;
  setUnlockAll: (v: boolean) => void;
  setSandbox: (spec: SandboxSpec) => void;
  reset: () => void;
}

export const STORAGE_KEY = 'agent-builder-progress';
/** Версия схемы хранилища. При изменении формата — увеличить и дописать migrate. */
export const STORAGE_VERSION = 1;

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      lang: initialLang(),
      levels: {},
      solutions: {},
      unlockAll: false,
      recaps: {},
      setRecap: (module, correct) => set((s) => ({ recaps: { ...s.recaps, [module]: Math.max(s.recaps?.[module] ?? 0, correct) } })),
      setLang: (lang) => set({ lang }),
      complete: (id, stars) =>
        set((s) => {
          const prev = s.levels[id];
          return { levels: { ...s.levels, [id]: { completed: true, stars: Math.max(prev?.stars ?? 0, stars) } } };
        }),
      saveSolution: (id, patch) => set((s) => ({ solutions: { ...s.solutions, [id]: { ...s.solutions[id], ...patch } } })),
      recordFailedRun: (id) =>
        set((s) => ({ solutions: { ...s.solutions, [id]: { ...s.solutions[id], failedRuns: (s.solutions[id]?.failedRuns ?? 0) + 1 } } })),
      markSolutionUsed: (id) => set((s) => ({ solutions: { ...s.solutions, [id]: { ...s.solutions[id], solutionUsed: true } } })),
      clearSolution: (id) =>
        set((s) => {
          const next = { ...s.solutions };
          delete next[id];
          return { solutions: next };
        }),
      setUnlockAll: (v) => set({ unlockAll: v }),
      setSandbox: (spec) => set({ sandbox: spec }),
      reset: () => set({ levels: {}, solutions: {}, unlockAll: false, sandbox: undefined, recaps: {} }),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => {
        // v0 → v1: формат не менялся, сохраняем как есть.
        if (version < STORAGE_VERSION) return persisted as ProgressState;
        return persisted as ProgressState;
      },
      partialize: (s) => ({ lang: s.lang, levels: s.levels, solutions: s.solutions, unlockAll: s.unlockAll, sandbox: s.sandbox, recaps: s.recaps }) as unknown as ProgressState,
    },
  ),
);

/** Уровень открыт, если он первый, если пройден предыдущий или включён режим «открыть всё». */
export function isUnlocked(ids: string[], levels: Record<string, LevelProgress>, id: string, unlockAll = false): boolean {
  if (unlockAll) return true;
  const i = ids.indexOf(id);
  if (i <= 0) return i === 0;
  // Уровень открыт, если пройден предыдущий, он сам или любой из следующих (карта могла измениться после обновления игры).
  return ids.slice(i - 1).some((x) => levels[x]?.completed);
}
