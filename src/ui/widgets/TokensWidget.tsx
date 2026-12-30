import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tokenize } from '../../core/tokenizer';
import { TOKEN_PHRASES, gradeTokens } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

const COLORS = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fbcfe8', '#ddd6fe', '#fed7aa'];

export function TokenView({ text }: { text: string }) {
  const toks = tokenize(text);
  return (
    <div className="token-view" aria-label={`${toks.length} tokens`}>
      {toks.map((tk, i) => (
        <span key={i} className="tok" style={{ background: COLORS[i % COLORS.length] }}>
          {tk.replace(/ /g, '·')}
        </span>
      ))}
    </div>
  );
}

export function TokensWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(lang === 'ru' ? 'Привет! Как дела у задачи SUP-101?' : 'Hi! How is issue SUP-101 doing?');
  const [answers, setAnswers] = useState<string[]>(TOKEN_PHRASES.map(() => ''));
  const [graded, setGraded] = useState<ReturnType<typeof gradeTokens> | null>(null);

  const check = () => {
    const g = gradeTokens(answers.map((a) => Number(a)), lang);
    setGraded(g);
    if (g.passed) onComplete(g.stars);
  };

  return (
    <div className="widget">
      <label className="field">
        <span>{t('widgets.sandboxLabel')}</span>
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <TokenView text={text} />
      <p className="muted">{t('widgets.tokenCount', { n: tokenize(text).length })}</p>
      <hr />
      <ol className="quiz">
        {TOKEN_PHRASES.map((p, i) => (
          <li key={i}>
            <code>{p[lang]}</code>
            <label>
              {t('widgets.yourGuess')}:{' '}
              <input
                type="number"
                min={0}
                className="num"
                value={answers[i]}
                onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
                data-testid={`tok-${i}`}
              />
            </label>
            {graded && (
              <span className={Math.abs(Number(answers[i]) - graded.real[i]) <= 1 ? 'ok' : 'bad'}>
                {' '}
                {t('widgets.realCount', { n: graded.real[i] })}
              </span>
            )}
            {graded && <TokenView text={p[lang]} />}
          </li>
        ))}
      </ol>
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('widgets.check')}
      </button>
    </div>
  );
}
