import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CONCEPTS, embed, rankSemantic, SEMANTIC_THRESHOLD } from '../../core/embed';
import { KB, searchKb } from '../../core/world';
import { EMB_QUERIES, gradeEmbeddings } from '../../levels/widgetLogic';
import type { WidgetProps } from './WidgetHost';

function Explorer({ query, lang }: { query: string; lang: WidgetProps['lang'] }) {
  const { t } = useTranslation();
  const vec = embed(query);
  const ranking = rankSemantic(query);
  const byWords = searchKb(query, 3);
  const max = Math.max(1, ...vec);
  return (
    <div className="emb-explorer">
      <h4 className="h-small">{t('emb.vector')}</h4>
      <div className="prob-bars">
        {CONCEPTS.map((c, i) => (
          <div key={c.id} className="prob-bar">
            <span>{c.label[lang]}</span>
            <div style={{ width: `${(vec[i] / max) * 100}%` }} />
            <em>{vec[i]}</em>
          </div>
        ))}
      </div>
      <div className="emb-cols">
        <div>
          <h4 className="h-small">🧭 {t('emb.byMeaning')}</h4>
          <ol>
            {ranking.slice(0, 3).map((s) => (
              <li key={s.article.id} className={s.score >= SEMANTIC_THRESHOLD ? '' : 'muted'}>
                <strong>{s.article.id}</strong> {s.article.title[lang]} <span className="muted small">cos = {s.score.toFixed(2)}</span>
              </li>
            ))}
          </ol>
          <p className="muted small">{t('emb.threshold', { v: SEMANTIC_THRESHOLD })}</p>
        </div>
        <div>
          <h4 className="h-small">🔤 {t('emb.byWords')}</h4>
          {byWords.length ? (
            <ol>
              {byWords.map((a) => (
                <li key={a.id}>
                  <strong>{a.id}</strong> {a.title[lang]}
                </li>
              ))}
            </ol>
          ) : (
            <p className="bad">{t('emb.nothing')}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmbeddingsWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(EMB_QUERIES[0].query[lang]);
  const [choices, setChoices] = useState<(string | undefined)[]>(EMB_QUERIES.map(() => undefined));
  const [checked, setChecked] = useState(false);

  const check = () => {
    setChecked(true);
    const g = gradeEmbeddings(choices);
    if (g.passed) onComplete(g.stars);
  };

  return (
    <div className="widget">
      <label className="field">
        <span>{t('emb.sandbox')}</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} data-testid="emb-query" />
      </label>
      <Explorer query={query} lang={lang} />
      <hr />
      <p>{t('emb.quiz')}</p>
      <ol className="quiz">
        {EMB_QUERIES.map((q, i) => {
          const right = q.answer;
          return (
            <li key={i} className={checked ? (choices[i] === right ? 'ok' : 'bad') : ''}>
              <p>«{q.query[lang]}»</p>
              <select value={choices[i] ?? ''} onChange={(e) => setChoices(choices.map((c, j) => (j === i ? e.target.value : c)))} aria-label={q.query[lang]} data-testid={`emb-choice-${i}`}>
                <option value="">—</option>
                {KB.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id}: {a.title[lang]}
                  </option>
                ))}
              </select>
              {checked && <Explorer query={q.query[lang]} lang={lang} />}
            </li>
          );
        })}
      </ol>
      <button type="button" className="primary" onClick={check} data-testid="check">
        {t('widgets.check')}
      </button>
    </div>
  );
}
