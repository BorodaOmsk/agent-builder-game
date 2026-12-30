import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import { RECAPS } from '../levels/recaps';
import { useProgress } from '../store/progress';
import { Quiz } from './Quiz';
import { SystemMap } from './SystemMap';

/** Итог модуля на карте: какие части схемы освоены, главное в трёх строках и три вопроса на закрепление. */
export function ModuleRecap({ module, lang }: { module: number; lang: Lang }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const best = useProgress((s) => s.recaps?.[module]);
  const setRecap = useProgress((s) => s.setRecap);
  const recap = RECAPS.find((r) => r.module === module);
  if (!recap) return null;
  return (
    <details
      className="recap"
      data-testid={`recap-${module}`}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        📌 {t('recap.title')}{' '}
        {best !== undefined && (
          <span className={best === 3 ? 'recap-done' : 'muted small'} data-testid={`recap-status-${module}`}>
            {best === 3 ? t('recap.done') : t('recap.partial', { n: best })}
          </span>
        )}
      </summary>
      {open && (
        <div className="recap-body">
          <div>
            <h4 className="h-small">{t('recap.learned')}</h4>
            <ul>
              {recap.summary.map((x, i) => (
                <li key={i}>{tr(x, lang)}</li>
              ))}
            </ul>
            <p className="muted small">{t('recap.mapHint')}</p>
            <SystemMap lang={lang} learnedUpTo={module} compact />
          </div>
          <div>
            <h4 className="h-small">{t('recap.check')}</h4>
            <Quiz questions={recap.questions} lang={lang} name={`recap${module}`} onChecked={(n) => setRecap(module, n)} />
          </div>
        </div>
      )}
    </details>
  );
}
