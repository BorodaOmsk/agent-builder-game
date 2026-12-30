import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr } from '../../core/types';
import { CONTEXT_BUDGET, CONTEXT_ITEMS, CONTEXT_TASKS, NEED_LABELS, gradeContext, tokensOf, type ContextTaskResult } from '../../levels/contextEngLogic';
import type { WidgetProps } from './WidgetHost';

/** «Инженерия контекста»: собрать контекст агента под бюджет окна для трёх задач. */
export function ContextEngWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [task, setTask] = useState(0);
  const [selections, setSelections] = useState<string[][]>(CONTEXT_TASKS.map(() => []));
  const [results, setResults] = useState<ContextTaskResult[] | null>(null);
  const selected = selections[task];
  const tokens = tokensOf(selected);

  const toggle = (id: string) => {
    setSelections(selections.map((sel, i) => (i !== task ? sel : sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])));
    setResults(null);
  };

  const check = () => {
    const g = gradeContext(selections);
    setResults(g.results);
    if (g.passed) onComplete(g.stars);
  };

  const r = results?.[task];
  return (
    <div className="widget context-eng">
      <div className="tabs small" role="tablist">
        {CONTEXT_TASKS.map((x, i) => (
          <button key={x.id} type="button" role="tab" aria-selected={i === task} onClick={() => setTask(i)} data-testid={`ctx-task-${i}`}>
            {results ? (results[i].ok ? '✅ ' : '❌ ') : ''}
            {t('contextEng.task', { n: i + 1 })}
          </button>
        ))}
      </div>
      <p className="source">
        <strong>💬 {t('contextEng.request')}:</strong> {tr(CONTEXT_TASKS[task].request, lang)}
      </p>
      <div className={`budget ${tokens > CONTEXT_BUDGET ? 'bad' : ''}`} data-testid="ctx-budget">
        <div className="budget-bar" style={{ width: `${Math.min(100, (tokens / CONTEXT_BUDGET) * 100)}%` }} />
        <span>{t('contextEng.budget', { n: tokens, max: CONTEXT_BUDGET })}</span>
      </div>
      <ul className="ctx-items">
        {CONTEXT_ITEMS.map((it) => (
          <li key={it.id}>
            <label className="choice">
              <input type="checkbox" checked={selected.includes(it.id)} onChange={() => toggle(it.id)} data-testid={`ctx-${it.id}`} /> {tr(it.label, lang)}{' '}
              <span className="muted small">· {it.tokens}</span>
            </label>
          </li>
        ))}
      </ul>
      {r && (
        <p className={r.ok ? 'ok' : 'bad'} role="status" data-testid="ctx-result">
          {r.ok
            ? r.minimal
              ? t('contextEng.okMinimal')
              : t('contextEng.okExtra')
            : r.problem === 'over-budget'
              ? t('contextEng.overBudget', { n: r.tokens, max: CONTEXT_BUDGET })
              : t('contextEng.missing', { what: r.missing.map((m) => tr(NEED_LABELS[m], lang)).join(', ') })}
        </p>
      )}
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('contextEng.checkAll')}
      </button>
    </div>
  );
}
