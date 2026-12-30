import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FAILS_TO_UNLOCK, gateState } from './gate';
import { useProgress } from './progress';

describe('кнопка «Показать решение»', () => {
  beforeEach(() => {
    localStorage.clear();
    act(() => useProgress.getState().reset());
  });

  it('закрыта, пока нет 3 неудачных запусков', () => {
    expect(gateState(undefined, false)).toMatchObject({ canShow: false, remaining: FAILS_TO_UNLOCK, cap: 3 });
    expect(gateState({ failedRuns: 2 }, false)).toMatchObject({ canShow: false, remaining: 1 });
    expect(gateState({ failedRuns: 3 }, false)).toMatchObject({ canShow: true, remaining: 0 });
  });

  it('у пройденного уровня решение доступно без ограничений', () => {
    expect(gateState(undefined, true).canShow).toBe(true);
  });

  it('после просмотра решения максимум 1 звезда', () => {
    expect(gateState({ failedRuns: 3, solutionUsed: true }, false).cap).toBe(1);
  });

  it('счётчик и флаг живут в хранилище и переживают сохранение', () => {
    const s = useProgress.getState();
    act(() => {
      s.recordFailedRun('l06');
      s.recordFailedRun('l06');
      s.recordFailedRun('l06');
      s.markSolutionUsed('l06');
    });
    expect(useProgress.getState().solutions.l06).toMatchObject({ failedRuns: 3, solutionUsed: true });
    const saved = JSON.parse(localStorage.getItem('agent-builder-progress')!);
    expect(saved.state.solutions.l06).toMatchObject({ failedRuns: 3, solutionUsed: true });
  });
});
