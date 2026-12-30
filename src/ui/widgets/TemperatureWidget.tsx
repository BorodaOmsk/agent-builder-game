import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { softmax } from '../../core/sampling';
import { TEMPERATURE_PREFIX, TEMPERATURE_TOKENS, creativeOk, sampleCompletions, stableOk } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

export function TemperatureWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [temp, setTemp] = useState(0.7);
  const [doneA, setDoneA] = useState(false);
  const [doneB, setDoneB] = useState(false);
  const samples = sampleCompletions(temp);
  const probs = softmax(TEMPERATURE_TOKENS.map((x) => x.logit), temp);

  const check = () => {
    const a = doneA || stableOk(temp);
    const b = doneB || creativeOk(temp);
    setDoneA(a);
    setDoneB(b);
    if (a && b) onComplete(3);
  };

  return (
    <div className="widget">
      <label className="field">
        <span>{t('widgets.temperature', { t: temp.toFixed(1) })}</span>
        <input type="range" min={0} max={2} step={0.1} value={temp} onChange={(e) => setTemp(Number(e.target.value))} data-testid="temperature" />
      </label>
      <div className="prob-bars">
        {TEMPERATURE_TOKENS.map((c, j) => (
          <div key={j} className="prob-bar">
            <span>{c.token[lang]}</span>
            <div style={{ width: `${probs[j] * 100}%` }} />
            <em>{(probs[j] * 100).toFixed(1)}%</em>
          </div>
        ))}
      </div>
      <h3 className="h-small">{t('widgets.samples')}</h3>
      <ol className="samples">
        {samples.map((s, i) => (
          <li key={i}>
            {TEMPERATURE_PREFIX[lang]}
            <strong>{TEMPERATURE_TOKENS[s].token[lang]}</strong>
          </li>
        ))}
      </ol>
      <ul className="tasks">
        <li>
          {t('widgets.taskA')} — {doneA ? t('widgets.done') : t('widgets.notYet')}
        </li>
        <li>
          {t('widgets.taskB')} — {doneB ? t('widgets.done') : t('widgets.notYet')}
        </li>
      </ul>
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('widgets.check')}
      </button>
    </div>
  );
}
