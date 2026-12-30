import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { COMPACT_MAX, EVAL_LABELS, EVAL_POOL, FAILURE_MODES, MIN_ANCHORS, MIN_MODES, MIN_TESTS, gradeEvals, type EvalGrade, type EvalLabel, type EvalSelection } from '../../levels/evalsLogic';
import type { WidgetProps } from './WidgetHost';

export function EvalsWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [sel, setSel] = useState<EvalSelection>({});
  const [grade, setGrade] = useState<EvalGrade | null>(null);

  const toggle = (id: string, on: boolean) =>
    setSel((s) => {
      const next = { ...s };
      if (on) next[id] = '';
      else delete next[id];
      return next;
    });

  const run = () => {
    const g = gradeEvals(sel, lang);
    setGrade(g);
    if (g.passed) onComplete(g.stars);
  };

  const rowOf = (id: string) => grade?.rows.find((r) => r.id === id);
  const chosen = Object.keys(sel).length;

  return (
    <div className="widget evals">
      <p className="muted">{t('evals.rules', { tests: MIN_TESTS, modes: MIN_MODES, anchors: MIN_ANCHORS, compact: COMPACT_MAX })}</p>
      <table className="evals-table">
        <thead>
          <tr>
            <th>{t('evals.include')}</th>
            <th>{t('evals.ticket')}</th>
            <th>{t('evals.expected')}</th>
            {grade && <th>{t('evals.botSays')}</th>}
          </tr>
        </thead>
        <tbody>
          {EVAL_POOL.map((tk) => {
            const on = sel[tk.id] !== undefined;
            const row = on ? rowOf(tk.id) : undefined;
            return (
              <tr key={tk.id} className={row ? (!row.expectationOk ? 'bad' : row.botOk ? '' : 'caught') : ''}>
                <td>
                  <input type="checkbox" checked={on} onChange={(e) => toggle(tk.id, e.target.checked)} aria-label={tk.text[lang]} data-testid={`eval-pick-${tk.id}`} />
                </td>
                <td>{tk.text[lang]}</td>
                <td>
                  <select
                    value={sel[tk.id] ?? ''}
                    disabled={!on}
                    onChange={(e) => setSel((s) => ({ ...s, [tk.id]: e.target.value as EvalLabel }))}
                    aria-label={`${t('evals.expected')}: ${tk.text[lang]}`}
                    data-testid={`eval-label-${tk.id}`}
                  >
                    <option value="">—</option>
                    {EVAL_LABELS.map((l) => (
                      <option key={l} value={l}>
                        {l} · {t(`evals.label.${l}`)}
                      </option>
                    ))}
                  </select>
                </td>
                {grade && (
                  <td>
                    {row ? (
                      <>
                        <code>{row.bot}</code>{' '}
                        {!row.expectationOk ? <span className="bad">⚠ {t('evals.verdict.wrongExpect')}</span> : row.botOk ? <span className="ok">✓ {t('evals.verdict.pass')}</span> : <span className="warn">🐞 {t('evals.verdict.caught')}</span>}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">{t('evals.chosen', { n: chosen })}</p>
      <button type="button" className="primary" onClick={run} data-testid="check">
        {t('evals.run')}
      </button>
      {grade && (
        <div className={`result-summary ${grade.passed ? 'ok' : 'bad'}`} role="status" data-testid="evals-result">
          <div>
            <strong>{grade.passed ? `✅ ${t('evals.passed')}` : `❌ ${t('evals.failed')}`}</strong>
            <ul>
              <li>{t('evals.summary.size', { n: grade.size })}</li>
              <li>
                {t('evals.summary.modes', { n: grade.caught.length })}
                {grade.caught.length > 0 && `: ${grade.caught.map((m) => t(`evals.mode.${m}`)).join(', ')}`}
              </li>
              {grade.caught.length === FAILURE_MODES.length && <li className="ok">{t('evals.summary.all')}</li>}
              <li>{t('evals.summary.anchors', { n: grade.anchors })}</li>
            </ul>
            {grade.reasons.length > 0 && (
              <ul className="bad">
                {grade.reasons.map((r) => (
                  <li key={r}>{t(`evals.reason.${r}`, { tests: MIN_TESTS, modes: MIN_MODES, anchors: MIN_ANCHORS })}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
