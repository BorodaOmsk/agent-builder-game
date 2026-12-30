import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import './i18n';
import { App } from './App';
import { LEVELS } from './levels';
import { isUnlocked, useProgress } from './store/progress';

describe('интерфейс', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#/';
    act(() => {
      useProgress.getState().reset();
      useProgress.getState().setLang('ru');
    });
  });

  it('рендерит карту и переключает язык', async () => {
    render(<App />);
    expect(await screen.findByText('Что такое LLM')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(await screen.findByText('What is an LLM')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('прогресс: следующий уровень открывается после прохождения и сохраняется', () => {
    const ids = LEVELS.map((l) => l.id);
    expect(isUnlocked(ids, useProgress.getState().levels, 'l02')).toBe(false);
    act(() => useProgress.getState().complete('l01', 2));
    expect(isUnlocked(ids, useProgress.getState().levels, 'l02')).toBe(true);
    act(() => useProgress.getState().complete('l01', 1));
    expect(useProgress.getState().levels.l01.stars).toBe(2);
    const saved = JSON.parse(localStorage.getItem('agent-builder-progress')!);
    expect(saved.version).toBe(1);
    expect(saved.state.levels.l01).toEqual({ completed: true, stars: 2 });
  });
});
