import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import type { Graph } from '../engine/types';
import type { TutorialStep } from '../levels/types';

/** Чек-лист обучающего уровня: шаги отмечаются сами по состоянию графа. */
export function Tutorial({ steps, graph, ran, passed, lang }: { steps: TutorialStep[]; graph: Graph; ran: boolean; passed: boolean; lang: Lang }) {
  const { t } = useTranslation();
  const done = steps.map((s) => s.done(graph, { ran, passed }));
  const current = done.findIndex((d) => !d);
  return (
    <section className="tutorial" aria-label={t('tutorial.title')} data-testid="tutorial">
      <h3 className="h-small">🎓 {t('tutorial.title')}</h3>
      <ol>
        {steps.map((s, i) => (
          <li key={s.id} className={done[i] ? 'done' : i === current ? 'current' : ''} data-testid={`tutorial-${s.id}`} data-done={done[i]}>
            <span aria-hidden>{done[i] ? '✅' : i === current ? '👉' : '○'}</span> <strong>{tr(s.title, lang)}</strong>
            {done[i] && <span className="muted small"> — {t('tutorial.done')}</span>}
            {i === current && <p className="small">{tr(s.hint, lang)}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
