import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import { RECAPS } from '../levels/recaps';
import { Quiz } from './Quiz';
import { SystemMap } from './SystemMap';

/** Итог модуля на карте: какие части схемы освоены, главное в трёх строках и три вопроса на закрепление. */
export function ModuleRecap({ module, lang }: { module: number; lang: Lang }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const recap = RECAPS.find((r) => r.module === module);
  if (!recap) return null;
  return (
    <details
      className="recap"
      data-testid={`recap-${module}`}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>📌 {t('recap.title')}</summary>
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
            <Quiz questions={recap.questions} lang={lang} name={`recap${module}`} />
          </div>
        </div>
      )}
    </details>
  );
}
