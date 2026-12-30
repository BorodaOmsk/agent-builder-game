import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr } from '../core/types';
import { LEVELS, fillRefs, levelById, nextLevel } from '../levels';
import type { LevelDef } from '../levels/types';
import { hrefOf } from '../router';
import { useSolutionGate } from '../store/gate';
import { isUnlocked, useProgress } from '../store/progress';
import { GraphLab } from './GraphLab';
import { Markdown } from './Markdown';
import { Stars } from './MapView';
import { Par } from './Par';
import { PromptLab } from './PromptLab';
import { StarRules } from './Results';
import { WidgetHost } from './widgets/WidgetHost';

/** Примерное время чтения: 150 слов в минуту, не меньше минуты. */
function readingMinutes(text: string): number {
  return Math.max(1, Math.round(text.split(/\s+/).length / 150));
}

export function LevelView({ id }: { id: string }) {
  const { t } = useTranslation();
  const level = levelById(id);
  const lang = useProgress((s) => s.lang);
  const levels = useProgress((s) => s.levels);
  const unlockAll = useProgress((s) => s.unlockAll);
  const complete = useProgress((s) => s.complete);
  const [justDone, setJustDone] = useState<number | null>(null);
  const gate = useSolutionGate(id);

  if (!level) {
    return (
      <div className="page">
        <a href={hrefOf({ name: 'map' })}>{t('level.back')}</a>
        <p>404</p>
      </div>
    );
  }
  if (!isUnlocked(LEVELS.map((l) => l.id), levels, id, unlockAll)) {
    return (
      <div className="page">
        <a href={hrefOf({ name: 'map' })}>{t('level.back')}</a>
        <p>🔒 {t('map.locked')}</p>
      </div>
    );
  }

  const onComplete = (stars: number) => {
    // Если игрок смотрел решение, за уровень засчитывается не больше одной звезды.
    const granted = Math.min(stars, gate.cap);
    complete(level.id, granted);
    setJustDone(granted);
  };
  const next = nextLevel(level.id);
  const best = levels[level.id];

  return (
    <div className={`level level-${level.kind}`}>
      <div className="level-col">
      <aside className="level-side level-intro" aria-label={t('level.goal')}>
        <a className="back" href={hrefOf({ name: 'map' })}>
          {t('level.back')}
        </a>
        <h1>
          <span className="muted">{level.num}.</span> {tr(level.title, lang)}
        </h1>
        {best?.completed && (
          <p className="muted small">
            {t('level.best')}: <Stars n={best.stars} />
          </p>
        )}
        {level.story && (
          <blockquote className="story" data-testid="story">
            <strong>{t('story.letter')}</strong>
            <p>{fillRefs(tr(level.story, lang))}</p>
          </blockquote>
        )}
        <div className="goal" data-testid="goal">
          <strong>🎯 {t('level.goal')}:</strong> {fillRefs(tr(level.goal, lang))}
        </div>
        <StarRules level={level} />
        <Par level={level} lang={lang} />
        {gate.used && <p className="solution-note">{t('level.solutionUsedNote')}</p>}
        {level.basics && (
          <div className="basics" data-testid="basics">
            <strong>💡 {t('theory.basics')}</strong>
            <Markdown text={fillRefs(tr(level.basics, lang))} />
          </div>
        )}
      </aside>
      <aside className="level-side level-more" aria-label={t('level.theory')}>
        <details className="theory theory-main" data-testid="theory">
          <summary>📖 {t('theory.more', { min: readingMinutes(tr(level.theory, lang)) })}</summary>
          <Markdown text={fillRefs(tr(level.theory, lang))} />
        </details>
        {level.practice && (
          <details className="theory practice" data-testid="practice">
            <summary>🌍 {t('theory.practice')}</summary>
            <Markdown text={fillRefs(tr(level.practice, lang))} />
          </details>
        )}
        <p className="muted small">
          {t('theory.unknownTerm')} <a href={hrefOf({ name: 'glossary' })}>{t('theory.glossaryLink')}</a>
        </p>
        {level.sources && level.sources.length > 0 && (
          <details className="theory sources" data-testid="sources">
            <summary>📚 {t('theory.sources')}</summary>
            <ul>
              {level.sources.map((x) => (
                <li key={x.url}>
                  <a href={x.url} target="_blank" rel="noopener noreferrer">
                    {tr(x.title, lang)}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
        <Hints level={level} />
      </aside>
      </div>
      <section className="level-main">
        {level.kind === 'graph' && (
          <p className="mobile-only desktop-hint" role="note" data-testid="desktop-hint">
            🖥️ {t('level.desktopHint')}
          </p>
        )}
        {justDone !== null && (
          <div className="complete-banner" role="status" data-testid="complete-banner">
            <span>
              🎉 {t('level.completed')} <Stars n={justDone} />
            </span>
            {next ? (
              <a className="button primary" href={hrefOf({ name: 'level', id: next.id })}>
                {t('level.next')}
              </a>
            ) : (
              <a className="button primary" href={hrefOf({ name: 'map' })}>
                {t('story.toMap')}
              </a>
            )}
          </div>
        )}
        {level.kind === 'widget' && <WidgetHost level={level} lang={lang} onComplete={onComplete} />}
        {level.kind === 'prompt' && <PromptLab level={level} lang={lang} onComplete={onComplete} />}
        {level.kind === 'graph' && <GraphLab level={level} lang={lang} onComplete={onComplete} />}
      </section>
    </div>
  );
}

function Hints({ level }: { level: LevelDef }) {
  const { t } = useTranslation();
  const lang = useProgress((s) => s.lang);
  const shown = useProgress((s) => s.solutions[level.id]?.hintsShown ?? 0);
  const save = useProgress((s) => s.saveSolution);
  if (!level.hints.length) return null;
  return (
    <div className="hints">
      <h2 className="h-small">💡 {t('level.hints')}</h2>
      <ol>
        {level.hints.slice(0, shown).map((h, i) => (
          <li key={i}>{fillRefs(tr(h, lang))}</li>
        ))}
      </ol>
      {shown < level.hints.length ? (
        <button type="button" onClick={() => save(level.id, { hintsShown: shown + 1 })}>
          {t('level.showHint')} ({shown + 1}/{level.hints.length})
        </button>
      ) : (
        <p className="muted small">{t('level.noMoreHints')}</p>
      )}
    </div>
  );
}
