import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { countTokens } from '../../core/tokenizer';
import { CONTEXT_BUDGET, CONTEXT_MESSAGES, CONTEXT_SUMMARY, contextView, gradeContext } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

export function ContextWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [win, setWin] = useState(40);
  const [summary, setSummary] = useState(false);
  const [checked, setChecked] = useState(false);
  const view = contextView(win, summary, lang);
  const overBudget = view.usedTokens > CONTEXT_BUDGET;

  const check = () => {
    setChecked(true);
    const g = gradeContext(win, summary, lang);
    if (g.passed) onComplete(g.stars);
  };

  return (
    <div className="widget">
      <label className="field">
        <span>{t('widgets.window', { n: win })}</span>
        <input type="range" min={10} max={160} step={5} value={win} onChange={(e) => setWin(Number(e.target.value))} data-testid="window" />
      </label>
      <label>
        <input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} data-testid="summary" /> {t('widgets.summary')}
      </label>
      <p className={overBudget ? 'bad' : 'muted'}>{t('widgets.used', { n: view.usedTokens, b: CONTEXT_BUDGET })}</p>
      <ol className="chat">
        {summary && <li className="summary">📝 {CONTEXT_SUMMARY[lang]}</li>}
        {CONTEXT_MESSAGES.map((m, i) => (
          <li key={i} className={view.visible[i] ? 'seen' : 'forgotten'}>
            {m[lang]} <small className="muted">({countTokens(m[lang])})</small>
          </li>
        ))}
      </ol>
      <p>
        <strong>{t('widgets.modelAnswer')}:</strong> {view.correct ? t('widgets.remembered') : t('widgets.forgot')}
      </p>
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('widgets.check')}
      </button>
      {checked && !gradeContext(win, summary, lang).passed && <p className="bad">✗</p>}
    </div>
  );
}
