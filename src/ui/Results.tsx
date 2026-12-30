import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CaseResult, LevelResult } from '../engine/runner';
import type { TraceEvent } from '../engine/types';
import type { LevelDef, StarRule } from '../levels/types';
import { Stars } from './MapView';
import { NoticePanel } from './Notice';

const KIND_ICON: Record<TraceEvent['kind'], string> = {
  node: '▸',
  llm: '🧠',
  tool: '🛠️',
  thought: '💭',
  route: '🔀',
  gate: '🚦',
  guard: '🛡️',
  human: '👤',
  handoff: '🤝',
  delegate: '📨',
  mcp: '🔌',
  memory: '💾',
  retrieve: '📚',
  merge: '🔗',
  output: '📤',
  error: '⛔',
  info: 'ℹ️',
};

export function StarRules({ level }: { level: LevelDef }) {
  const { t } = useTranslation();
  const fmt = (r?: StarRule) => (r ? t(`run.metric_${r.metric}`, { max: r.max }) : '—');
  if (!level.stars) return null;
  return <p className="muted small">{t('run.starRules', { two: fmt(level.stars.two), three: fmt(level.stars.three) })}</p>;
}

export function ResultSummary({ result, starCap = 3 }: { result: LevelResult; starCap?: number }) {
  const { t } = useTranslation();
  const failed = result.cases.filter((c) => !c.passed).length;
  const stars = Math.min(result.stars, starCap);
  return (
    <div className={`result-summary ${result.passed ? 'ok' : 'bad'}`} role="status" data-testid="result-summary">
      <strong>{result.passed ? `✅ ${t('run.passed')}` : `❌ ${t('run.failed', { n: failed })}`}</strong>
      {result.passed && <Stars n={stars} />}
      {result.passed && stars < result.stars && <span className="muted small">🔓 {t('run.solutionCap')}</span>}
      <span className="metrics-inline">
        {t('run.tokens')}: {result.totals.tokens} · {t('run.cost')}: {result.totals.cost} · {t('run.llmCalls')}: {result.totals.llmCalls}
      </span>
    </div>
  );
}

export function CaseList({ result, selected, onSelect }: { result: LevelResult; selected: number; onSelect: (i: number) => void }) {
  const { t } = useTranslation();
  return (
    <ul className="case-list">
      {result.cases.map((c, i) => (
        <li key={c.id} className={`${c.passed ? 'ok' : 'bad'} ${i === selected ? 'selected' : ''}`}>
          <button type="button" onClick={() => onSelect(i)} aria-pressed={i === selected}>
            <span aria-hidden>{c.passed ? '✅' : '❌'}</span> {t('run.case')} {c.id}
          </button>
          {i === selected && <CaseDetails c={c} />}
        </li>
      ))}
    </ul>
  );
}

function CaseDetails({ c }: { c: CaseResult }) {
  const { t } = useTranslation();
  return (
    <div className="case-details">
      <div>
        <span className="label">{t('run.input')}:</span> <pre className="io">{c.input}</pre>
      </div>
      <div>
        <span className="label">{t('run.output')}:</span> <pre className="io" data-testid="case-output">{c.output || '—'}</pre>
      </div>
      {c.error && (
        <div className="error-box">
          {t('run.error')}: {c.error}
        </div>
      )}
      <ul className="checks">
        {c.checks.map((ch, i) => (
          <li key={i} className={ch.ok ? 'ok' : 'bad'}>
            {ch.ok ? '✓' : '✗'} {ch.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Пошаговый плеер трассировки. Сообщает текущий узел наружу — граф подсвечивает его. */
export function TracePlayer({ trace, onNode }: { trace: TraceEvent[]; onNode?: (nodeId: string | undefined, visited: string[]) => void }) {
  const { t } = useTranslation();
  const events = useMemo(() => trace.filter((e) => e.kind !== 'node'), [trace]);
  const [step, setStep] = useState(events.length - 1);
  const [playing, setPlaying] = useState(false);

  // Сообщаем графу текущий блок и все блоки, через которые поток уже прошёл (для подсветки и анимации рёбер).
  useEffect(() => {
    const ev = events[step];
    const idx = ev ? trace.indexOf(ev) : -1;
    const visited = [...new Set(trace.slice(0, idx + 1).map((e) => e.nodeId).filter((x): x is string => !!x))];
    onNode?.(ev?.nodeId, visited);
  }, [step, events, trace, onNode]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStep((s) => {
        if (s >= events.length - 1) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 700);
    return () => window.clearInterval(id);
  }, [playing, events.length]);

  if (!events.length) return <p className="muted">{t('run.noTrace')}</p>;
  return (
    <div className="trace">
      <div className="trace-controls">
        <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} aria-label="prev">
          {t('run.prev')}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!playing && step >= events.length - 1) setStep(0);
            setPlaying(!playing);
          }}
        >
          {playing ? t('run.pause') : t('run.play')}
        </button>
        <button type="button" onClick={() => setStep((s) => Math.min(events.length - 1, s + 1))} aria-label="next">
          {t('run.nextStep')}
        </button>
        <span className="muted small">{t('run.step', { i: step + 1, n: events.length })}</span>
      </div>
      <ol className="trace-list" data-testid="trace">
        {events.map((e, i) => (
          <li key={i} className={`ev ev-${e.kind} ${i === step ? 'current' : ''} ${i > step ? 'future' : ''}`} onClick={() => setStep(i)}>
            <span className="ev-icon" aria-hidden>
              {KIND_ICON[e.kind]}
            </span>
            {e.agent && <span className="ev-agent">{e.agent}</span>}
            {e.tool && <code className="ev-tool">{e.tool}</code>}
            <span className="ev-text">{e.text}</span>
            {e.tokens !== undefined && (
              <span className="ev-cost">
                {e.tokens} tok · {e.cost} cr{e.model ? ` · ${e.model}` : ''}
              </span>
            )}
            {i === step && e.meta?.notice && <NoticePanel items={e.meta.notice} compact />}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Наблюдаемость: агрегированные метрики по узлам. */
export function MetricsTable({ result, nodeName }: { result: LevelResult; nodeName: (id: string) => string }) {
  const { t } = useTranslation();
  const rows = useMemo(() => {
    const m = new Map<string, { tokens: number; cost: number; calls: number; tools: number }>();
    for (const c of result.cases) {
      for (const e of c.trace) {
        const key = e.nodeId ?? '—';
        const r = m.get(key) ?? { tokens: 0, cost: 0, calls: 0, tools: 0 };
        if (e.kind === 'llm') {
          r.tokens += e.tokens ?? 0;
          r.cost += e.cost ?? 0;
          r.calls++;
        }
        if (e.kind === 'tool') r.tools++;
        m.set(key, r);
      }
    }
    return [...m.entries()].filter(([, r]) => r.calls || r.tools).sort((a, b) => b[1].cost - a[1].cost);
  }, [result]);
  return (
    <table className="metrics-table">
      <thead>
        <tr>
          <th>{t('run.node')}</th>
          <th>{t('run.llmCalls')}</th>
          <th>{t('run.tokens')}</th>
          <th>{t('run.cost')}</th>
          <th>{t('run.toolCalls')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([id, r]) => (
          <tr key={id}>
            <td>{id === '—' ? '—' : nodeName(id)}</td>
            <td>{r.calls}</td>
            <td>{r.tokens}</td>
            <td>{Math.round(r.cost * 100) / 100}</td>
            <td>{r.tools}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const resultIds = new WeakMap<object, number>();
let nextResultId = 0;

/** Панель результатов: сводка, тесты, трассировка выбранного теста, метрики. Новый результат — новое состояние панели. */
export function ResultsPanel(props: { result: LevelResult; starCap?: number; onNode?: (id: string | undefined, visited: string[]) => void; nodeName?: (id: string) => string }) {
  let id = resultIds.get(props.result);
  if (id === undefined) {
    id = ++nextResultId;
    resultIds.set(props.result, id);
  }
  return <ResultsPanelInner key={id} {...props} />;
}

function ResultsPanelInner({ result, starCap, onNode, nodeName }: { result: LevelResult; starCap?: number; onNode?: (id: string | undefined, visited: string[]) => void; nodeName?: (id: string) => string }) {
  const { t } = useTranslation();
  const firstBad = result.cases.findIndex((c) => !c.passed);
  const [selected, setSelected] = useState(firstBad >= 0 ? firstBad : 0);
  const [tab, setTab] = useState<'trace' | 'metrics'>('trace');
  const c = result.cases[selected];
  return (
    <div className="results">
      <ResultSummary result={result} starCap={starCap} />
      <div className="results-body">
        <CaseList result={result} selected={selected} onSelect={setSelected} />
        <div className="results-trace">
          <div className="tabs small" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'trace'} onClick={() => setTab('trace')}>
              {t('run.trace')}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'metrics'} onClick={() => setTab('metrics')}>
              {t('run.metrics')}
            </button>
          </div>
          {tab === 'trace' && c && <TracePlayer key={selected} trace={c.trace} onNode={onNode} />}
          {tab === 'metrics' && <MetricsTable result={result} nodeName={nodeName ?? ((id) => id)} />}
        </div>
      </div>
    </div>
  );
}
