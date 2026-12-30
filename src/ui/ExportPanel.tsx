import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Lang } from '../core/types';
import type { Graph } from '../engine/types';
import { EXPORT_FILE, EXPORT_TARGETS, REQUIREMENTS, exportCode, type ExportTarget } from '../export';
import { CodeEditor } from './CodeEditor';

/** Вкладка «Экспорт»: граф как самостоятельный Python-файл (OpenAI SDK или LangGraph). */
export function ExportPanel({ graph, lang }: { graph: Graph; lang: Lang }) {
  const { t } = useTranslation();
  const [target, setTarget] = useState<ExportTarget>('openai');
  const [copied, setCopied] = useState(false);
  const code = useMemo(() => exportCode(graph, target, lang), [graph, target, lang]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* буфер обмена недоступен: пользователь может скопировать текст из редактора */
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/x-python;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = EXPORT_FILE;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="export-panel">
      <div className="toolbar">
        <label>
          {t('export.target')}:{' '}
          <select value={target} onChange={(e) => setTarget(e.target.value as ExportTarget)} data-testid="export-target">
            {EXPORT_TARGETS.map((x) => (
              <option key={x} value={x}>
                {t(`export.targets.${x}`)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={copy} data-testid="export-copy">
          {copied ? t('export.copied') : t('export.copy')}
        </button>
        <button type="button" className="primary" onClick={download} data-testid="export-download">
          {t('export.download', { file: EXPORT_FILE })}
        </button>
      </div>
      <p className="muted small">{t(`export.about.${target}`)}</p>
      <p className="small">
        {t('export.install')}: <code>{REQUIREMENTS[target]}</code>
      </p>
      <p className="muted small">{t('export.note')}</p>
      <CodeEditor value={code} language="python" readOnly label={t('export.title')} />
    </div>
  );
}
