import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { countTokens } from '../core/tokenizer';
import type { Lang } from '../core/types';
import { runLevel, type LevelResult } from '../engine/runner';
import { resolve, type LevelDef, type PromptCfg } from '../levels/types';
import { useSolutionGate } from '../store/gate';
import { useProgress } from '../store/progress';
import { LiveNotice } from './Notice';
import { ResultsPanel } from './Results';

export function PromptLab({ level, lang, onComplete }: { level: LevelDef; lang: Lang; onComplete: (stars: number) => void }) {
  const { t } = useTranslation();
  const saved = useProgress((s) => s.solutions[level.id]?.prompt);
  const save = useProgress((s) => s.saveSolution);
  const initial = resolve(level.prompt!.initial, lang);
  const cfg: PromptCfg = saved ?? initial;
  const [result, setResult] = useState<LevelResult | null>(null);
  const lockedT = !!level.prompt?.lockTemperature;
  const gate = useSolutionGate(level.id);

  const update = (patch: Partial<PromptCfg>) => save(level.id, { prompt: { ...cfg, ...patch } });

  const run = () => {
    const r = runLevel(level, { kind: 'prompt', prompt: cfg }, lang);
    setResult(r);
    if (r.passed) onComplete(r.stars);
    else gate.recordFail();
  };

  return (
    <div className="prompt-lab">
      <div className="toolbar">
        <button type="button" className="primary" onClick={run} data-testid="run">
          {t('run.run')}
        </button>
        <button type="button" onClick={() => window.confirm(t('level.resetConfirm')) && save(level.id, { prompt: initial })}>
          {t('level.reset')}
        </button>
        {level.reference?.prompt && (
          <button
            type="button"
            className="link"
            disabled={!gate.canShow}
            data-testid="show-solution"
            onClick={() => {
              if (!window.confirm(t('level.solutionConfirm'))) return;
              save(level.id, { prompt: resolve(level.reference!.prompt!, lang) });
              gate.markUsed();
            }}
          >
            {gate.canShow ? t('level.solution') : t('level.solutionLocked', { n: gate.remaining })}
          </button>
        )}
      </div>
      <label className="field">
        <span>{t('prompt.system')}</span>
        <textarea rows={3} value={cfg.system} onChange={(e) => update({ system: e.target.value })} data-testid="system" />
      </label>
      <label className="field">
        <span>
          {t('prompt.prompt')} <small className="muted">— {t('prompt.inputHint', { input: '{{input}}' })}</small>
        </span>
        <textarea rows={8} value={cfg.prompt} onChange={(e) => update({ prompt: e.target.value })} data-testid="prompt" />
      </label>
      <div className="row">
        <label className="field inline">
          <span>
            {t('prompt.temperature')}: {cfg.temperature.toFixed(1)} {lockedT && <small className="muted">({t('prompt.locked')})</small>}
          </span>
          <input type="range" min={0} max={2} step={0.1} value={cfg.temperature} disabled={lockedT} onChange={(e) => update({ temperature: Number(e.target.value) })} />
        </label>
        <label className="field inline">
          <span>{t('prompt.model')}</span>
          <select value={cfg.model} onChange={(e) => update({ model: e.target.value as PromptCfg['model'] })}>
            <option value="large">large</option>
            <option value="small">small</option>
          </select>
        </label>
        <span className="muted small">{t('prompt.tokens', { n: countTokens(cfg.system) + countTokens(cfg.prompt) })}</span>
      </div>
      <LiveNotice system={cfg.system} prompt={cfg.prompt} />
      {result && <ResultsPanel result={result} starCap={gate.cap} />}
    </div>
  );
}
