import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { STARTER_CODE, generateCode } from '../codegen/codegen';
import type { Lang } from '../core/types';
import type { LevelResult } from '../engine/runner';
import type { Graph } from '../engine/types';
import type { LevelDef } from '../levels/types';
import type { SandboxSpec } from '../levels/sandbox';
import type { CodeLanguage } from '../sandbox/protocol';
import { runCode } from '../sandbox/runCode';
import { useSolutionGate } from '../store/gate';
import { useProgress } from '../store/progress';
import { API_DOC } from './apiDoc';
import { CodeEditor } from './CodeEditor';
import { Markdown } from './Markdown';
import { ResultsPanel } from './Results';

interface Props {
  level: LevelDef;
  lang: Lang;
  graph: Graph;
  sandbox?: SandboxSpec;
  onComplete?: (stars: number) => void;
}

/** Режим кода: TS/JS или Python, генерация из графа, запуск в Web Worker. */
export function CodePanel({ level, lang, graph, sandbox, onComplete }: Props) {
  const { t } = useTranslation();
  const saved = useProgress((s) => s.solutions[level.id]);
  const save = useProgress((s) => s.saveSolution);
  const language: CodeLanguage = saved?.codeLanguage ?? 'js';
  const code = saved?.code?.[language] ?? generateCode(graph, language, lang);
  const [status, setStatus] = useState<'idle' | 'running' | 'loading-python'>('idle');
  const [result, setResult] = useState<LevelResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gate = useSolutionGate(level.id);

  const setCode = (v: string) => save(level.id, { code: { ...saved?.code, [language]: v } });

  const run = async () => {
    setStatus('running');
    setError(null);
    try {
      const r = await runCode({
        levelId: level.id,
        sandbox,
        code,
        language,
        lang,
        onStatus: (s) => setStatus(s === 'loading-python' ? 'loading-python' : 'running'),
      });
      setResult(r);
      if (r.passed) onComplete?.(r.stars);
      else gate.recordFail();
    } catch (e) {
      const msg = (e as Error).message;
      setResult(null);
      setError(msg.startsWith('timeout') ? t('run.timeout') : msg);
    } finally {
      setStatus('idle');
    }
  };

  return (
    <div className="code-panel">
      <div className="toolbar">
        <label>
          {t('code.language')}:{' '}
          <select value={language} onChange={(e) => save(level.id, { codeLanguage: e.target.value as CodeLanguage })} data-testid="code-language">
            <option value="js">{t('code.ts')}</option>
            <option value="python">{t('code.python')}</option>
          </select>
        </label>
        <button type="button" onClick={() => window.confirm(t('code.fromGraphConfirm')) && setCode(generateCode(graph, language, lang))} data-testid="from-graph">
          {t('code.fromGraph')}
        </button>
        <button type="button" onClick={() => setCode(STARTER_CODE[language](lang))}>
          {t('code.starter')}
        </button>
        <button type="button" className="primary" onClick={run} disabled={status !== 'idle'} data-testid="run-code">
          {status === 'idle' ? t('code.runCode') : status === 'loading-python' ? t('run.loadingPython') : t('run.running')}
        </button>
      </div>
      <p className="muted small">{t('code.readonlyNote')}</p>
      <CodeEditor key={language} value={code} onChange={setCode} language={language} label={t('graph.tabCode')} />
      {error && (
        <div className="error-box" role="alert" data-testid="code-error">
          {error}
        </div>
      )}
      {result && <ResultsPanel result={result} starCap={gate.cap} />}
      <details className="api-doc">
        <summary>{t('code.api')}</summary>
        <Markdown text={API_DOC[lang]} />
      </details>
    </div>
  );
}
