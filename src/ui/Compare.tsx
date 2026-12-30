import { useTranslation } from 'react-i18next';
import type { LevelResult } from '../engine/runner';

type MetricKey = 'tokens' | 'cost' | 'llmCalls' | 'toolCalls';
const ROWS: MetricKey[] = ['cost', 'tokens', 'llmCalls', 'toolCalls'];

/** Сравнение метрик решения игрока с базовым решением уровня. Меньше — лучше. */
export function ComparisonPanel({ mine, base, name }: { mine: LevelResult; base: LevelResult; name: string }) {
  const { t } = useTranslation();
  const label = (k: MetricKey) => (k === 'cost' ? t('run.cost') : k === 'tokens' ? t('run.tokens') : k === 'llmCalls' ? t('run.llmCalls') : t('run.toolCalls'));
  return (
    <section className="compare" aria-label={t('compare.title')} data-testid="compare">
      <h3 className="h-small">⚖️ {t('compare.title')}</h3>
      <table className="metrics-table">
        <thead>
          <tr>
            <th />
            <th>{t('compare.mine')}</th>
            <th>{name}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('compare.tests')}</td>
            <td>{mine.passed ? '✅' : '❌'}</td>
            <td>{base.passed ? '✅' : '❌'}</td>
          </tr>
          {ROWS.map((k) => {
            const a = mine.totals[k];
            const b = base.totals[k];
            return (
              <tr key={k}>
                <td>{label(k)}</td>
                <td className={a < b ? 'ok' : a > b ? 'bad' : ''}>{Math.round(a * 100) / 100}</td>
                <td>{Math.round(b * 100) / 100}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {mine.passed && base.passed && <p className="muted small">{mine.totals.cost < base.totals.cost ? t('compare.cheaper', { pct: Math.round((1 - mine.totals.cost / base.totals.cost) * 100) }) : t('compare.notCheaper')}</p>}
    </section>
  );
}
