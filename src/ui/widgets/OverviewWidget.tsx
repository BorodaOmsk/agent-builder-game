import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PARTS } from '../../levels/systemMap';
import { PartDetails, SystemMap } from '../SystemMap';
import type { WidgetProps } from './WidgetHost';

/** Уровень «Карта»: игрок открывает каждую часть схемы и видит, где она изучается. */
export function OverviewWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | undefined>();
  const [done, setDone] = useState(false);
  const part = PARTS.find((p) => p.id === selected);

  const select = (id: string) => {
    setSelected(id);
    const next = new Set(visited).add(id);
    setVisited(next);
    if (!done && next.size === PARTS.length) {
      setDone(true);
      onComplete(3);
    }
  };

  return (
    <div className="widget overview-widget">
      <p className="muted small" data-testid="overview-progress">
        {t('map2.progress', { n: visited.size, total: PARTS.length })}
      </p>
      <SystemMap lang={lang} visited={visited} selected={selected} onSelect={select} />
      {part ? <PartDetails part={part} lang={lang} /> : <p className="muted">{t('map2.pick')}</p>}
    </div>
  );
}
