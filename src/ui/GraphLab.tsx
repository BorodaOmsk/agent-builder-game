import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../core/types';
import { nodeName } from '../engine/interpreter';
import { runLevel, type LevelResult } from '../engine/runner';
import type { Graph } from '../engine/types';
import { validateGraph } from '../engine/validate';
import type { SandboxSpec } from '../levels/sandbox';
import { resolve, type LevelDef } from '../levels/types';
import { useSolutionGate } from '../store/gate';
import { useProgress } from '../store/progress';
import { ComparisonPanel } from './Compare';
import { GraphEditor } from './graph/GraphEditor';
import { ResultsPanel } from './Results';
import { Tutorial } from './Tutorial';

// Редактор кода (CodeMirror) грузится только при открытии вкладки «Код».
const CodePanel = lazy(() => import('./CodePanel').then((m) => ({ default: m.CodePanel })));
const ExportPanel = lazy(() => import('./ExportPanel').then((m) => ({ default: m.ExportPanel })));

interface Props {
  level: LevelDef;
  lang: Lang;
  onComplete?: (stars: number) => void;
  sandbox?: SandboxSpec;
}

/** Уровень-конструктор: граф + режим кода. Граф хранится локально и сохраняется с задержкой. */
export function GraphLab({ level, lang, onComplete, sandbox }: Props) {
  const { t } = useTranslation();
  const savedGraph = useProgress((s) => s.solutions[level.id]?.graph);
  const save = useProgress((s) => s.saveSolution);
  const initial = useCallback(() => resolve(level.graph!.initial, lang), [level, lang]);
  const [graph, setGraphState] = useState<Graph>(() => savedGraph ?? initial());
  const [tab, setTab] = useState<'graph' | 'code' | 'export'>('graph');
  const [result, setResult] = useState<LevelResult | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [highlight, setHighlight] = useState<string | undefined>();
  const [flow, setFlow] = useState<{ visited: string[]; current?: string } | undefined>();
  const onStep = useCallback((current: string | undefined, visited: string[]) => {
    setHighlight(current);
    setFlow({ visited, current });
  }, []);
  const timer = useRef<number | undefined>(undefined);
  const gate = useSolutionGate(level.id);
  const baseline = useMemo(
    () => (level.baseline ? runLevel(level, { kind: 'graph', graph: resolve(level.baseline.graph, lang) }, lang) : null),
    [level, lang],
  );

  const setGraph = useCallback(
    (g: Graph) => {
      setGraphState(g);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => save(level.id, { graph: g }), 300);
    },
    [level.id, save],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const run = () => {
    const errs = validateGraph(graph, lang);
    setErrors(errs);
    if (errs.length) {
      setResult(null);
      return;
    }
    const r = runLevel(level, { kind: 'graph', graph }, lang);
    setResult(r);
    if (r.passed) onComplete?.(r.stars);
    else gate.recordFail();
  };

  const replace = (g: Graph) => {
    setGraph(g);
    setResult(null);
    setErrors([]);
    setFlow(undefined);
    setHighlight(undefined);
  };

  const names = new Map(graph.nodes.map((n) => [n.id, nodeName(n)]));

  return (
    <div className="graph-lab">
      <div className="toolbar">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'graph'} onClick={() => setTab('graph')} data-testid="tab-graph">
            🧩 {t('graph.tabGraph')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'code'} onClick={() => setTab('code')} data-testid="tab-code">
            {'</>'} {t('graph.tabCode')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'export'} onClick={() => setTab('export')} data-testid="tab-export">
            📦 {t('graph.tabExport')}
          </button>
        </div>
        {tab === 'graph' && (
          <>
            <button type="button" className="primary" onClick={run} data-testid="run">
              {t('run.run')}
            </button>
            <button type="button" onClick={() => window.confirm(t('level.resetConfirm')) && replace(initial())}>
              {t('level.reset')}
            </button>
            {level.reference?.graph && (
              <button
                type="button"
                className="link"
                disabled={!gate.canShow}
                data-testid="show-solution"
                onClick={() => {
                  if (!window.confirm(t('level.solutionConfirm'))) return;
                  replace(resolve(level.reference!.graph!, lang));
                  gate.markUsed();
                }}
              >
                {gate.canShow ? t('level.solution') : t('level.solutionLocked', { n: gate.remaining })}
              </button>
            )}
          </>
        )}
      </div>
      {tab === 'graph' ? (
        <>
          {level.tutorial && <Tutorial steps={level.tutorial} graph={graph} ran={!!result} passed={!!result?.passed} lang={lang} />}
          <GraphEditor
            graph={graph}
            onChange={setGraph}
            palette={level.graph!.palette}
            tools={level.graph!.tools ?? []}
            servers={level.graph!.servers ?? []}
            lang={lang}
            highlight={highlight}
            flow={flow}
            nodeDefaults={level.graph!.nodeDefaults ? resolve(level.graph!.nodeDefaults, lang) : undefined}
            forcedTemperature={level.force?.temperature}
          />
          {errors.length > 0 && (
            <div className="error-box" role="alert">
              <strong>{t('run.validation')}</strong>
              <ul>
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {result && baseline && level.baseline && <ComparisonPanel mine={result} base={baseline} name={tr(level.baseline.name, lang)} />}
          {result && <ResultsPanel result={result} starCap={gate.cap} onNode={onStep} nodeName={(id) => names.get(id) ?? id} />}
        </>
      ) : tab === 'export' ? (
        <Suspense fallback={<p className="muted">…</p>}>
          <ExportPanel graph={graph} lang={lang} />
        </Suspense>
      ) : (
        <Suspense fallback={<p className="muted">…</p>}>
          <CodePanel level={level} lang={lang} graph={graph} sandbox={sandbox} onComplete={onComplete} />
        </Suspense>
      )}
    </div>
  );
}
