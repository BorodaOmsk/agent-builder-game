import { useProgress, type SavedSolution } from './progress';

/** Сколько неудачных запусков нужно, чтобы открылась кнопка «Показать решение». */
export const FAILS_TO_UNLOCK = 3;
/** Максимум звёзд за уровень, если игрок смотрел решение. */
export const STAR_CAP_AFTER_SOLUTION = 1;

export interface GateState {
  failed: number;
  remaining: number;
  /** Решение можно показать: уже пройденный уровень или 3 неудачных запуска. */
  canShow: boolean;
  used: boolean;
  /** Сколько звёзд максимум можно получить сейчас. */
  cap: number;
}

export function gateState(sol: SavedSolution | undefined, completed: boolean): GateState {
  const failed = sol?.failedRuns ?? 0;
  const used = !!sol?.solutionUsed;
  return {
    failed,
    remaining: Math.max(0, FAILS_TO_UNLOCK - failed),
    canShow: completed || failed >= FAILS_TO_UNLOCK,
    used,
    cap: used ? STAR_CAP_AFTER_SOLUTION : 3,
  };
}

export function useSolutionGate(levelId: string) {
  const sol = useProgress((s) => s.solutions[levelId]);
  const completed = useProgress((s) => !!s.levels[levelId]?.completed);
  const recordFail = useProgress((s) => s.recordFailedRun);
  const markUsed = useProgress((s) => s.markSolutionUsed);
  return { ...gateState(sol, completed), recordFail: () => recordFail(levelId), markUsed: () => markUsed(levelId) };
}
