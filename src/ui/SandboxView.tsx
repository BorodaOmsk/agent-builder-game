import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr } from '../core/types';
import { CATALOG } from '../engine/catalog';
import type { Graph } from '../engine/types';
import { DEFAULT_SANDBOX, sandboxLevel, type SandboxSpec } from '../levels/sandbox';
import { useProgress } from '../store/progress';
import { GraphLab } from './GraphLab';

export interface SandboxExport {
  format: 'agent-builder-sandbox';
  version: 1;
  graph: Graph;
  tests: SandboxSpec['tests'];
  code?: { js?: string; python?: string };
}

/** Проверка импортируемого файла: файл — недоверенные данные. */
export function parseSandboxExport(text: string): SandboxExport {
  const v = JSON.parse(text);
  if (!v || v.format !== 'agent-builder-sandbox' || !v.graph || !Array.isArray(v.graph.nodes) || !Array.isArray(v.graph.edges)) throw new Error('format');
  for (const n of v.graph.nodes) {
    if (typeof n.id !== 'string' || !(n.type in CATALOG) || typeof n.position?.x !== 'number' || typeof n.position?.y !== 'number') throw new Error(`node ${n?.id}`);
    n.data = n.data && typeof n.data === 'object' ? n.data : {};
  }
  for (const e of v.graph.edges) if (typeof e.source !== 'string' || typeof e.target !== 'string' || typeof e.id !== 'string') throw new Error('edge');
  const tests = Array.isArray(v.tests) ? v.tests.filter((x: any) => typeof x?.input === 'string').map((x: any, i: number) => ({ id: String(i + 1), input: x.input.slice(0, 2000), expect: typeof x.expect === 'string' ? x.expect.slice(0, 200) : undefined })) : [];
  const code = v.code && typeof v.code === 'object' ? { js: typeof v.code.js === 'string' ? v.code.js : undefined, python: typeof v.code.python === 'string' ? v.code.python : undefined } : undefined;
  return { format: 'agent-builder-sandbox', version: 1, graph: v.graph, tests, code };
}

export function SandboxView() {
  const { t } = useTranslation();
  const lang = useProgress((s) => s.lang);
  const spec = useProgress((s) => s.sandbox) ?? DEFAULT_SANDBOX;
  const setSpec = useProgress((s) => s.setSandbox);
  const solution = useProgress((s) => s.solutions.sandbox);
  const save = useProgress((s) => s.saveSolution);
  const [version, setVersion] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const level = useMemo(() => sandboxLevel(spec), [spec]);

  const updateTest = (i: number, patch: Partial<SandboxSpec['tests'][number]>) => setSpec({ tests: spec.tests.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  const doExport = () => {
    const data: SandboxExport = { format: 'agent-builder-sandbox', version: 1, graph: solution?.graph ?? (level.graph!.initial as Graph), tests: spec.tests, code: solution?.code };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'agent-builder-sandbox.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const doImport = async (f: File) => {
    try {
      const data = parseSandboxExport(await f.text());
      save('sandbox', { graph: data.graph, code: data.code });
      setSpec({ tests: data.tests.length ? data.tests : DEFAULT_SANDBOX.tests });
      setVersion((v) => v + 1);
      setImportError(null);
    } catch (e) {
      setImportError(t('sandbox.importError', { msg: (e as Error).message }));
    }
  };

  return (
    <div className="sandbox">
      <aside className="level-side">
        <h1>🧪 {t('sandbox.title')}</h1>
        <p>{tr(level.goal, lang)}</p>
        <h2 className="h-small">{t('sandbox.tests')}</h2>
        <ol className="sandbox-tests">
          {spec.tests.map((x, i) => (
            <li key={i}>
              <label className="field">
                <span>{t('sandbox.input')}</span>
                <textarea rows={2} value={x.input} onChange={(e) => updateTest(i, { input: e.target.value })} />
              </label>
              <label className="field">
                <span>{t('sandbox.expect')}</span>
                <input value={x.expect ?? ''} onChange={(e) => updateTest(i, { expect: e.target.value || undefined })} />
              </label>
              <button type="button" className="link danger" onClick={() => setSpec({ tests: spec.tests.filter((_, j) => j !== i).map((y, j) => ({ ...y, id: String(j + 1) })) })}>
                ✕
              </button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setSpec({ tests: [...spec.tests, { id: String(spec.tests.length + 1), input: '' }] })}>
          {t('sandbox.addTest')}
        </button>
        <div className="row">
          <button type="button" onClick={doExport} data-testid="export">
            {t('sandbox.export')}
          </button>
          <button type="button" onClick={() => file.current?.click()}>
            {t('sandbox.import')}
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} data-testid="import-file" />
        </div>
        {importError && (
          <p className="bad" role="alert">
            {importError}
          </p>
        )}
      </aside>
      <section className="level-main">
        <GraphLab key={version} level={level} lang={lang} sandbox={spec} />
      </section>
    </div>
  );
}
