import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import { LEVELS } from '../levels';
import { MODULES } from '../levels/types';
import { hrefOf } from '../router';
import { AUTHOR_URL } from './author';
import { ModuleRecap } from './ModuleRecap';
import { isUnlocked, useProgress } from '../store/progress';

export function Stars({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <span className="stars" aria-label={`${n} / ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < n ? 'on' : 'off'} aria-hidden>
          ★
        </span>
      ))}
    </span>
  );
}

const KIND_ICON = { widget: '🎛️', prompt: '✍️', graph: '🧩' } as const;

export function MapView() {
  const { t } = useTranslation();
  const lang = useProgress((s) => s.lang) as Lang;
  const levels = useProgress((s) => s.levels);
  const unlockAll = useProgress((s) => s.unlockAll);
  const setUnlockAll = useProgress((s) => s.setUnlockAll);
  const reset = useProgress((s) => s.reset);
  const ids = LEVELS.map((l) => l.id);
  const done = LEVELS.filter((l) => levels[l.id]?.completed).length;
  const totalStars = Object.values(levels).reduce((a, l) => a + l.stars, 0);
  // Следующий шаг: первый непройденный открытый уровень.
  const current = LEVELS.find((l) => !levels[l.id]?.completed && isUnlocked(ids, levels, l.id, unlockAll));

  return (
    <div className="map">
      <section className="map-intro">
        <p>{t('map.intro')}</p>
        <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={LEVELS.length} aria-valuenow={done}>
          <div style={{ width: `${(done / LEVELS.length) * 100}%` }} />
        </div>
        <p className="muted">{t('map.progress', { done, total: LEVELS.length })}</p>
        {current && (
          <a className="button primary continue" href={hrefOf({ name: 'level', id: current.id })} data-testid="continue">
            ▶ {done === 0 ? t('map.start', { n: current.num, title: tr(current.title, lang) }) : t('map.continue', { n: current.num, title: tr(current.title, lang) })}
          </a>
        )}
        <div className="map-tools">
          <label>
            <input type="checkbox" checked={unlockAll} onChange={(e) => setUnlockAll(e.target.checked)} /> {t('app.unlockAll')}
          </label>
          <button type="button" className="link danger" onClick={() => window.confirm(t('app.resetConfirm')) && reset()}>
            {t('app.resetProgress')}
          </button>
        </div>
      </section>
      {done === LEVELS.length && (
        <section className="finale" data-testid="finale" aria-labelledby="finale-title">
          <h2 id="finale-title">{t('story.finaleTitle')}</h2>
          <p>{t('story.finaleText')}</p>
          <p>{t('story.finaleStars', { n: totalStars, max: LEVELS.length * 3 })}</p>
          <p className="muted" data-testid="finale-author">
            {t('author.finale')}{' '}
            <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
              {t('author.github')}
            </a>
          </p>
          <a className="button primary" href={hrefOf({ name: 'glossary' })}>
            {t('story.finaleGlossary')}
          </a>
        </section>
      )}
      {MODULES.map((m) => {
        const items = LEVELS.filter((l) => l.module === m.id);
        return (
          <section key={m.id} className="module" aria-labelledby={`mod-${m.id}`}>
            <h2 id={`mod-${m.id}`}>
              <span className="module-num">{m.id < 6 ? m.id : '★'}</span> {tr(m.title, lang)}
            </h2>
            <p className="module-story muted">{tr(m.story, lang)}</p>
            <ol className="level-grid">
              {items.map((l) => {
                const open = isUnlocked(ids, levels, l.id, unlockAll);
                const p = levels[l.id];
                const content = (
                  <>
                    <span className="level-num">
                      {KIND_ICON[l.kind]} {t('map.level', { n: l.num })}
                    </span>
                    <span className="level-title">{tr(l.title, lang)}</span>
                    {p?.completed ? <Stars n={p.stars} /> : open ? <span className="muted">—</span> : <span aria-hidden>🔒</span>}
                  </>
                );
                return (
                  <li key={l.id}>
                    {open ? (
                      <a className={`level-card ${p?.completed ? 'done' : ''} ${current?.id === l.id ? 'current' : ''}`} aria-current={current?.id === l.id ? 'step' : undefined} href={hrefOf({ name: 'level', id: l.id })} data-testid={`level-${l.id}`}>
                        {content}
                      </a>
                    ) : (
                      <span className="level-card locked" title={t('map.locked')} aria-disabled="true" data-testid={`level-${l.id}`}>
                        {content}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            <ModuleRecap module={m.id} lang={lang} />
          </section>
        );
      })}
    </div>
  );
}
