import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NEXT_TOKEN_TASKS, gradeNextToken, greedyIndex, probabilities } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

export function NextTokenWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [choices, setChoices] = useState<(number | undefined)[]>(NEXT_TOKEN_TASKS.map(() => undefined));
  const [checked, setChecked] = useState(false);

  const check = () => {
    setChecked(true);
    const g = gradeNextToken(choices.map((c) => c ?? -1));
    if (g.passed) onComplete(g.stars);
  };

  return (
    <div className="widget">
      <p>{t('widgets.chooseNext')}</p>
      {NEXT_TOKEN_TASKS.map((task, i) => {
        const probs = probabilities(task, 1);
        const best = greedyIndex(task);
        return (
          <fieldset key={i} className="next-token">
            <legend>
              «{task.prefix[lang]} <strong>___</strong>»
            </legend>
            <div className="choices">
              {task.candidates.map((c, j) => (
                <label key={j} className={`choice ${checked && j === best ? 'ok' : ''} ${checked && choices[i] === j && j !== best ? 'bad' : ''}`}>
                  <input type="radio" name={`nt-${i}`} checked={choices[i] === j} onChange={() => setChoices(choices.map((x, k) => (k === i ? j : x)))} />
                  {c.token[lang]}
                  {checked && <span className="prob">{(probs[j] * 100).toFixed(1)}%</span>}
                </label>
              ))}
            </div>
            {checked && (
              <div className="prob-bars" aria-label={t('widgets.probabilities')}>
                {task.candidates.map((c, j) => (
                  <div key={j} className="prob-bar">
                    <span>{c.token[lang]}</span>
                    <div style={{ width: `${probs[j] * 100}%` }} />
                  </div>
                ))}
              </div>
            )}
          </fieldset>
        );
      })}
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('widgets.check')}
      </button>
    </div>
  );
}
