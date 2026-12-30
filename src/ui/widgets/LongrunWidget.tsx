import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr } from '../../core/types';
import { HARNESS_OPTIONS, LR_CAPACITY, LR_STEPS, simulateHarness, type HarnessConfig, type LrEvent, type LrResult } from '../../levels/longrunLogic';
import type { WidgetProps } from './WidgetHost';

/** «Долгая задача: смены агентов»: настроить обвязку и посмотреть, как проходят сессии. */
export function LongrunWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [cfg, setCfg] = useState<HarnessConfig>({ progress: false, planner: false, evaluator: false, parallel: false });
  const [result, setResult] = useState<LrResult | null>(null);

  const run = () => {
    const r = simulateHarness(cfg);
    setResult(r);
    if (r.outcome === 'success') onComplete(3);
  };

  const event = (e: LrEvent) => {
    switch (e.kind) {
      case 'start':
        return e.known.length ? t('longrun.evStartKnown', { steps: e.known.join(', ') }) : t('longrun.evStartBlank');
      case 'do':
        return t('longrun.evDo', { n: e.step });
      case 'review-fail':
        return t('longrun.evReviewFail', { n: e.step });
      case 'fix':
        return t('longrun.evFix', { n: e.step });
      case 'declare-done':
        return t('longrun.evDone');
      case 'conflict':
        return t('longrun.evConflict');
    }
  };

  return (
    <div className="widget longrun-widget">
      <p className="source">
        📦 {t('longrun.task', { steps: LR_STEPS, capacity: LR_CAPACITY })}
      </p>
      {HARNESS_OPTIONS.map((o) => (
        <label key={o.key} className="choice">
          <input
            type="checkbox"
            checked={cfg[o.key]}
            onChange={() => {
              setCfg({ ...cfg, [o.key]: !cfg[o.key] });
              setResult(null);
            }}
            data-testid={`lr-${o.key}`}
          />{' '}
          <strong>{tr(o.label, lang)}</strong>
          <span className="muted small"> — {tr(o.hint, lang)}</span>
        </label>
      ))}
      <button type="button" className="primary" onClick={run} data-testid="check">
        {t('longrun.run')}
      </button>
      {result && (
        <div data-testid="lr-result">
          <ol className="lr-sessions">
            {result.sessions.map((log, i) => (
              <li key={i}>
                <strong>{t('longrun.session', { n: i + 1 })}</strong>
                <ul>
                  {log.map((e, j) => (
                    <li key={j} className={e.kind === 'review-fail' || e.kind === 'conflict' || (e.kind === 'do' && e.bug && !cfg.evaluator) ? 'bad' : ''}>
                      {event(e)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className={result.outcome === 'success' ? 'ok' : 'bad'} role="status" data-testid="lr-outcome">
            {t(`longrun.outcome.${result.outcome}`, { sessions: result.sessions.length, cost: result.cost })}
          </p>
        </div>
      )}
    </div>
  );
}
