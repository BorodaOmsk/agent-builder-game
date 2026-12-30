import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Lang } from '../core/types';
import { runLevel } from '../engine/runner';
import { resolve, type LevelDef } from '../levels/types';

/** «Пар» уровня: метрики эталонного решения (без самого решения), чтобы было с чем сравнивать себя. */
export function Par({ level, lang }: { level: LevelDef; lang: Lang }) {
  const { t } = useTranslation();
  const par = useMemo(() => {
    const ref = level.reference;
    if (!ref || !level.tests?.length) return null;
    if (level.kind === 'graph' && ref.graph) {
      const graph = resolve(ref.graph, lang);
      return { ...runLevel(level, { kind: 'graph', graph }, lang).totals, nodes: graph.nodes.length };
    }
    if (level.kind === 'prompt' && ref.prompt) return { ...runLevel(level, { kind: 'prompt', prompt: resolve(ref.prompt, lang) }, lang).totals, nodes: undefined };
    return null;
  }, [level, lang]);
  if (!par) return null;
  const round = (n: number) => Math.round(n * 100) / 100;
  return (
    <p className="par muted small" data-testid="par">
      🏁 {t('story.par')}: {t('run.cost')} {round(par.cost)} · {t('run.tokens')} {par.tokens} · {t('run.llmCalls')} {par.llmCalls}
      {par.nodes !== undefined && ` · ${t('story.parNodes')} ${par.nodes}`}
    </p>
  );
}
