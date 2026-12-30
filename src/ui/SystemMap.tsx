import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import { LEVELS } from '../levels';
import { PARTS, ZONES, type SystemPart } from '../levels/systemMap';
import { hrefOf } from '../router';

interface Props {
  lang: Lang;
  /** Части, по которым уже кликнули (отмечаются галочкой). */
  visited?: Set<string>;
  selected?: string;
  onSelect?: (id: string) => void;
  /** Подсветить части, которые появляются в модулях до этого номера включительно. */
  learnedUpTo?: number;
  compact?: boolean;
}

/** Схема агентной системы: зоны и части. Кликабельна, если передан onSelect. */
export function SystemMap({ lang, visited, selected, onSelect, learnedUpTo, compact }: Props) {
  const { t } = useTranslation();
  const state = (p: SystemPart) => {
    if (learnedUpTo === undefined) return '';
    return p.module <= learnedUpTo ? 'learned' : 'later';
  };
  return (
    <div className={`system-map ${compact ? 'compact' : ''}`} data-testid="system-map">
      <p className="system-map-flow" aria-hidden>
        📥 {t('map2.flowRequest')} → 🛡️ → 🤖 {t('map2.flowAgent')} → 🛡️ → 📤 {t('map2.flowAnswer')}
      </p>
      {ZONES.map((z) => (
        <section key={z.id} className={`zone zone-${z.id}`}>
          <h4 className="zone-title">{tr(z.title, lang)}</h4>
          <div className="zone-parts">
            {PARTS.filter((p) => p.zone === z.id).map((p) => {
              const content = (
                <>
                  <span className="part-icon" aria-hidden>
                    {p.icon}
                  </span>
                  <span className="part-title">{tr(p.title, lang)}</span>
                  {visited?.has(p.id) && <span className="part-check" aria-label={t('map2.seen')}>✓</span>}
                </>
              );
              const cls = `part ${state(p)} ${selected === p.id ? 'selected' : ''}`;
              return onSelect ? (
                <button key={p.id} type="button" className={cls} onClick={() => onSelect(p.id)} aria-pressed={selected === p.id} data-testid={`part-${p.id}`}>
                  {content}
                </button>
              ) : (
                <span key={p.id} className={cls}>
                  {content}
                </span>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Описание выбранной части и ссылки на уровни, где она разбирается. */
export function PartDetails({ part, lang }: { part: SystemPart; lang: Lang }) {
  const { t } = useTranslation();
  const levels = part.levels.map((id) => LEVELS.find((l) => l.id === id)).filter((l) => l !== undefined);
  return (
    <div className="part-details" data-testid="part-details">
      <h3 className="h-small">
        <span aria-hidden>{part.icon}</span> {tr(part.title, lang)}
      </h3>
      <p>{tr(part.text, lang)}</p>
      {levels.length > 0 && (
        <p className="muted small">
          {t('map2.whereLearned')}:{' '}
          {levels.map((l, i) => (
            <span key={l.id}>
              {i > 0 && ', '}
              <a href={hrefOf({ name: 'level', id: l.id })}>
                {l.num}. {tr(l.title, lang)}
              </a>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
