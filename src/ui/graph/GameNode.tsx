import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { memo } from 'react';
import { tr, type Lang } from '../../core/types';
import { CATALOG } from '../../engine/catalog';
import type { GNode } from '../../engine/types';

export type GameNodeData = { g: GNode; lang: Lang; highlighted?: boolean };
export type GameFlowNode = Node<GameNodeData, 'game'>;

function summary(g: GNode): string {
  const d = g.data;
  switch (g.type) {
    case 'llm':
      return `${d.model ?? 'large'} · t=${Number(d.temperature ?? 0).toFixed(1)}${d.system ? ' · role' : ''}`;
    case 'tool':
      return String(d.tool);
    case 'mcp':
      return `server: ${d.server}`;
    case 'agent':
      return `${d.specialty ? `${d.specialty} · ` : ''}max ${d.maxSteps || '∞'} · ${d.model ?? 'large'}`;
    case 'gate':
      return `${d.check}${d.arg ? `: ${d.arg}` : ''}`;
    case 'router':
      return `${d.model ?? 'large'}`;
    case 'merge':
      return String(d.mode);
    case 'memory':
      return d.mode === 'summary' ? 'summary' : `buffer ${d.size}`;
    case 'retriever':
      return `top-k ${d.k}`;
    case 'evaluator':
      return `${d.criteria} · ≤${d.maxRounds}`;
    case 'guardrail':
      return String(d.mode);
    case 'orchestrator':
    case 'supervisor':
      return `${d.model ?? 'large'}`;
    default:
      return '';
  }
}

export const GameNode = memo(function GameNode({ data, selected }: NodeProps<GameFlowNode>) {
  const { g, lang, highlighted } = data;
  const def = CATALOG[g.type];
  const outs = def.outputs(g.data);
  const title = g.data.label || g.data.name || tr(def.label, lang);
  return (
    <div
      className={`gnode gnode-${g.type} ${selected ? 'selected' : ''} ${highlighted ? 'hl' : ''} ${g.locked ? 'locked' : ''}`}
      style={{ borderColor: def.color, minHeight: 56 + Math.max(0, outs.length - 1) * 20 }}
      data-testid={`node-${g.id}`}
    >
      {def.hasIn && <Handle type="target" position={Position.Left} id="in" className="h-in" />}
      {def.acceptsAttach && <Handle type="target" position={Position.Bottom} id="tools" className="h-tools" style={{ left: '30%' }} title="tools / memory / human" />}
      {def.attach && <Handle type="source" position={Position.Top} id="attach" className="h-attach" title="attach" />}
      {def.team && <Handle type="source" position={Position.Bottom} id="team" className="h-team" title="team" />}
      {def.handoff && <Handle type="source" position={Position.Bottom} id="handoff" className="h-handoff" style={{ left: '75%' }} title="handoff" />}
      <div className="gnode-head" style={{ background: def.color }}>
        <span aria-hidden>{def.icon}</span> {title}
        {g.locked && <span className="lock" aria-label="locked"> 🔒</span>}
      </div>
      <div className="gnode-body">{summary(g)}</div>
      {outs.map((h, i) => {
        const top = outs.length === 1 ? '50%' : `${((i + 1) / (outs.length + 1)) * 100}%`;
        return (
          <span key={h}>
            {(outs.length > 1 || h !== 'out') && (
              <span className="out-label" style={{ top }}>
                {h}
              </span>
            )}
            <Handle type="source" position={Position.Right} id={h} className={`h-out h-${h}`} style={{ top }} />
          </span>
        );
      })}
    </div>
  );
});
