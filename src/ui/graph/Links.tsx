import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CATALOG } from '../../engine/catalog';
import { nodeName } from '../../engine/interpreter';
import type { GNode, Graph } from '../../engine/types';
import { outputHandlesOf, validTargets } from './graphOps';

interface Props {
  node: GNode;
  graph: Graph;
  onLink: (handle: string, targetId: string) => void;
  onUnlink: (edgeId: string) => void;
}

/**
 * Меню «Соединения»: то же, что перетаскивание точек мышью, но через списки.
 * Работает с клавиатуры, на телефоне и для тех, кому трудно попасть в маленькую точку.
 */
export function LinksSection({ node, graph, onLink, onUnlink }: Props) {
  const { t } = useTranslation();
  const handles = outputHandlesOf(node);
  const [handleChoice, setHandle] = useState('');
  const [targetChoice, setTarget] = useState('');
  const handle = handles.some((h) => h.handle === handleChoice) ? handleChoice : (handles[0]?.handle ?? '');
  const targets = handle ? validTargets(graph, node.id, handle) : [];
  const target = targets.some((n) => n.id === targetChoice) ? targetChoice : (targets[0]?.id ?? '');
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const label = (id: string) => {
    const n = byId.get(id);
    return n ? `${CATALOG[n.type].icon} ${nodeName(n)}` : id;
  };
  const handleLabel = (h: string) => (['attach', 'team', 'handoff', 'out'].includes(h) ? t(`graph.handle.${h}`) : h);
  const outgoing = graph.edges.filter((e) => e.source === node.id);
  const incoming = graph.edges.filter((e) => e.target === node.id);

  return (
    <section className="links" aria-label={t('graph.links')} data-testid="links">
      <h4 className="h-small">🔗 {t('graph.links')}</h4>
      {handles.length > 0 && (
        <>
          <div className="field">
            <label htmlFor={`lk-h-${node.id}`}>{t('graph.linkFrom')}</label>
            <select id={`lk-h-${node.id}`} value={handle} onChange={(e) => setHandle(e.target.value)} data-testid="link-handle">
              {handles.map((h) => (
                <option key={h.handle} value={h.handle}>
                  {handleLabel(h.handle)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`lk-t-${node.id}`}>{t('graph.linkTo')}</label>
            <select id={`lk-t-${node.id}`} value={target} onChange={(e) => setTarget(e.target.value)} disabled={!targets.length} data-testid="link-target">
              {targets.map((n) => (
                <option key={n.id} value={n.id}>
                  {label(n.id)}
                </option>
              ))}
            </select>
          </div>
          <button type="button" disabled={!target} onClick={() => onLink(handle, target)} data-testid="link-add">
            {t('graph.linkBtn')}
          </button>
          {!targets.length && <p className="muted small">{t('graph.linkNone')}</p>}
        </>
      )}
      {outgoing.length + incoming.length === 0 && <p className="muted small">{t('graph.noLinks')}</p>}
      <ul className="link-list">
        {outgoing.map((e) => (
          <li key={e.id}>
            <span>
              {handleLabel(e.sourceHandle ?? 'out')} → {label(e.target)}
            </span>
            <button type="button" className="link danger" onClick={() => onUnlink(e.id)} aria-label={`${t('graph.unlink')}: ${label(e.target)}`}>
              ✕
            </button>
          </li>
        ))}
        {incoming.map((e) => (
          <li key={e.id} className="incoming">
            <span>
              {label(e.source)} ({handleLabel(e.sourceHandle ?? 'out')}) →
            </span>
            <button type="button" className="link danger" onClick={() => onUnlink(e.id)} aria-label={`${t('graph.unlink')}: ${label(e.source)}`}>
              ✕
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
