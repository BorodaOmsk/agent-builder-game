import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HALLU_ANSWERS, HALLU_FIXES, HALLU_SOURCE, gradeHallucination } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

export function HallucinationWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [marks, setMarks] = useState<(boolean | undefined)[]>(HALLU_ANSWERS.map(() => undefined));
  const [fix, setFix] = useState<number | undefined>();
  const [checked, setChecked] = useState(false);

  const check = () => {
    setChecked(true);
    const g = gradeHallucination(marks, fix);
    if (g.passed) onComplete(g.stars);
  };

  return (
    <div className="widget">
      <div className="source">
        <strong>📄 {t('widgets.source')}:</strong> {HALLU_SOURCE[lang]}
      </div>
      <ol className="quiz">
        {HALLU_ANSWERS.map((a, i) => (
          <li key={i} className={checked ? (marks[i] === a.grounded ? 'ok' : 'bad') : ''}>
            <p>«{a.text[lang]}»</p>
            <label>
              <input type="radio" name={`h-${i}`} checked={marks[i] === true} onChange={() => setMarks(marks.map((m, j) => (j === i ? true : m)))} /> ✅ {t('widgets.grounded')}
            </label>{' '}
            <label>
              <input type="radio" name={`h-${i}`} checked={marks[i] === false} onChange={() => setMarks(marks.map((m, j) => (j === i ? false : m)))} /> 🌀 {t('widgets.hallucination')}
            </label>
          </li>
        ))}
      </ol>
      <fieldset>
        <legend>{t('widgets.whichFix')}</legend>
        {HALLU_FIXES.map((f, i) => (
          <label key={i} className={`choice ${checked && f.correct ? 'ok' : ''}`}>
            <input type="radio" name="fix" checked={fix === i} onChange={() => setFix(i)} /> {f.text[lang]}
          </label>
        ))}
      </fieldset>
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('widgets.check')}
      </button>
    </div>
  );
}
