import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../../core/types';
import { toolSpec, toolsOfServer } from '../../core/world';
import { MAX_TOOL_SLOTS } from '../../engine/agent';
import { CATALOG, type ParamDef } from '../../engine/catalog';
import type { GNode, Graph } from '../../engine/types';
import { LiveNotice } from '../Notice';
import { LinksSection } from './Links';

interface Props {
  node?: GNode;
  graph: Graph;
  onLink: (handle: string, targetId: string) => void;
  onUnlink: (edgeId: string) => void;
  lang: Lang;
  tools: string[];
  servers: string[];
  slots?: number;
  forcedTemperature?: number;
  onChange: (data: Record<string, any>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

export function Inspector({ node, graph, onLink, onUnlink, lang, tools, servers, slots, forcedTemperature, onChange, onDelete, onDuplicate }: Props) {
  const { t } = useTranslation();
  if (!node) {
    return (
      <aside className="inspector" aria-label={t('graph.inspector')}>
        <h3 className="h-small">{t('graph.inspector')}</h3>
        <p className="muted small">{t('graph.selectNode')}</p>
      </aside>
    );
  }
  const def = CATALOG[node.type];
  const locked = !!node.locked;
  const set = (key: string, value: unknown) => onChange({ ...node.data, [key]: value });

  const options = (p: ParamDef) => {
    if (p.options === 'tools') return tools.map((x) => ({ value: x, label: `${x}${toolSpec(x)?.risky ? ' ⚠️' : ''}` }));
    if (p.options === 'servers') return servers.map((x) => ({ value: x, label: `${x}: ${toolsOfServer(x).join(', ')}` }));
    return (p.options ?? []).map((o) => ({ value: o.value, label: tr(o.label, lang) }));
  };

  return (
    <aside className="inspector" aria-label={t('graph.inspector')} data-testid="inspector">
      <h3 className="h-small">
        {def.icon} {tr(def.label, lang)}
      </h3>
      <p className="muted small">{tr(def.description, lang)}</p>
      {locked && <p className="note">🔒 {t('graph.lockedNode')}</p>}
      {slots !== undefined && <p className={slots > MAX_TOOL_SLOTS ? 'bad small' : 'muted small'}>{t('graph.slots', { n: slots })}</p>}
      {node.type === 'tool' && toolSpec(node.data.tool) && <p className="small">{toolSpec(node.data.tool)!.description[lang]}</p>}
      {def.params.map((p) => {
        const value = node.data[p.key];
        const forced = p.key === 'temperature' && forcedTemperature !== undefined;
        const id = `p-${node.id}-${p.key}`;
        return (
          <div className="field" key={p.key}>
            <label htmlFor={id}>
              {tr(p.label, lang)}
              {forced && <small className="muted"> ({t('prompt.locked')}: {forcedTemperature})</small>}
            </label>
            {p.type === 'textarea' && (
              <textarea
                id={id}
                rows={p.key === 'prompt' ? 6 : 3}
                value={value ?? ''}
                disabled={locked}
                placeholder={node.type === 'tool' && p.key === 'description' ? toolSpec(String(node.data.tool))?.description[lang] : undefined}
                onChange={(e) => set(p.key, e.target.value)}
              />
            )}
            {p.type === 'text' && <input id={id} value={value ?? ''} disabled={locked} onChange={(e) => set(p.key, e.target.value)} />}
            {p.type === 'number' && (
              <input id={id} type="number" min={p.min} max={p.max} step={p.step} value={value ?? 0} disabled={locked || forced} onChange={(e) => set(p.key, Number(e.target.value))} />
            )}
            {p.type === 'select' && (
              <select id={id} value={value ?? ''} disabled={locked} onChange={(e) => set(p.key, e.target.value)}>
                {options(p).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
            {p.type === 'checkbox' && <input id={id} type="checkbox" checked={!!value} disabled={locked} onChange={(e) => set(p.key, e.target.checked)} />}
          </div>
        );
      })}
      <LinksSection key={node.id} node={node} graph={graph} onLink={onLink} onUnlink={onUnlink} />
      {node.type === 'llm' && <LiveNotice system={String(node.data.system ?? '')} prompt={String(node.data.prompt ?? '')} compact />}
      {!locked && node.type !== 'input' && node.type !== 'output' && (
        <div className="row">
          <button type="button" onClick={onDuplicate} data-testid="duplicate">
            {t('graph.duplicate')}
          </button>
          <button type="button" className="danger" onClick={onDelete}>
            {t('graph.delete')}
          </button>
        </div>
      )}
    </aside>
  );
}
