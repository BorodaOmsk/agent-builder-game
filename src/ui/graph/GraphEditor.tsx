import {
  Background,
  ControlButton,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type NodeChangeset,
} from '@xyflow/react';
import { useCallback, useMemo, useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { tr, type Lang } from '../../core/types';
import { toolSpec } from '../../core/world';
import { CATALOG } from '../../engine/catalog';
import type { GEdge, GNode, Graph, NodeType } from '../../engine/types';
import { GameNode, type GameFlowNode } from './GameNode';
import { isValidLink, linkNodes, unlink } from './graphOps';
import { Inspector } from './Inspector';

const nodeTypes = { game: GameNode };

/** Масштаб поля: крупные символы вместо иконок и подсказки на языке игры. Блокировки поля нет: новичку она мешает. */
function ZoomControls() {
  const { t } = useTranslation();
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const buttons = [
    { symbol: '＋', label: t('graph.zoomIn'), action: () => zoomIn(), id: 'zoom-in' },
    { symbol: '−', label: t('graph.zoomOut'), action: () => zoomOut(), id: 'zoom-out' },
    { symbol: '⤢\uFE0E', label: t('graph.fitView'), action: () => fitView({ padding: 0.12, maxZoom: 1.1 }), id: 'fit-view' },
  ];
  return (
    <Controls showZoom={false} showFitView={false} showInteractive={false} className="zoom-controls">
      {buttons.map((b) => (
        <ControlButton key={b.id} onClick={b.action} title={b.label} aria-label={b.label} data-testid={b.id}>
          <span aria-hidden>{b.symbol}</span>
        </ControlButton>
      ))}
    </Controls>
  );
}

const EDGE_STYLE: Record<string, { stroke: string; strokeDasharray?: string }> = {
  attach: { stroke: '#ea580c', strokeDasharray: '6 4' },
  team: { stroke: '#2563eb', strokeDasharray: '6 4' },
  handoff: { stroke: '#16a34a', strokeDasharray: '6 4' },
};

function toFlowEdge(e: GEdge, flow?: { visited: string[]; current?: string }): Edge {
  const special = EDGE_STYLE[e.sourceHandle ?? ''];
  // Поток данных: ребро, ведущее в текущий блок, «бежит»; пройденные рёбра подсвечены.
  const si = flow ? flow.visited.indexOf(e.source) : -1;
  const ti = flow ? flow.visited.indexOf(e.target) : -1;
  const travelled = si >= 0 && ti > si;
  const active = travelled && flow?.current === e.target;
  const label = e.sourceHandle && !['out', 'attach', 'team', 'handoff'].includes(e.sourceHandle) ? e.sourceHandle : e.sourceHandle === 'handoff' ? 'handoff' : undefined;
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? 'out',
    targetHandle: e.targetHandle ?? 'in',
    label,
    style: special,
    animated: active,
    markerEnd: special ? undefined : { type: MarkerType.ArrowClosed },
    className: [e.sourceHandle === 'fail' || e.sourceHandle === 'block' ? 'edge-fail' : '', travelled ? 'edge-travelled' : '', active ? 'edge-active' : ''].filter(Boolean).join(' ') || undefined,
  };
}

function toFlowNode(n: GNode, lang: Lang, highlighted: boolean, selectedId?: string): GameFlowNode {
  return {
    id: n.id,
    type: 'game',
    position: n.position,
    data: { g: n, lang, highlighted },
    deletable: !n.locked,
    selected: n.id === selectedId,
    ariaLabel: `${tr(CATALOG[n.type].label, lang)}: ${n.data.name || n.data.label || n.id}`,
  };
}

let idCounter = 0;
export function newId(type: string): string {
  idCounter++;
  return `${type}_${Date.now().toString(36)}${idCounter}`;
}

export interface GraphEditorProps {
  graph: Graph;
  onChange: (g: Graph) => void;
  palette: NodeType[];
  tools: string[];
  servers: string[];
  lang: Lang;
  highlight?: string;
  forcedTemperature?: number;
  /** Значения по умолчанию для новых блоков (уровень может подставить, например, готовый промпт). */
  nodeDefaults?: Partial<Record<NodeType, Record<string, unknown>>>;
  /** Блоки и рёбра, по которым только что шёл поток данных (анимация при проигрывании трассировки). */
  flow?: { visited: string[]; current?: string };
}

function EditorInner({ graph, onChange, palette, tools, servers, lang, highlight, forcedTemperature, nodeDefaults, flow }: GraphEditorProps) {
  const { t } = useTranslation();
  const rf = useReactFlow();
  const [selected, setSelected] = useState<string | undefined>();
  const wrapper = useRef<HTMLDivElement>(null);

  // Размеры узлов, измеренные React Flow, храним отдельно: в модели графа они не нужны.
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({});

  const nodes: GameFlowNode[] = useMemo(
    () => graph.nodes.map((n) => ({ ...toFlowNode(n, lang, n.id === highlight, selected), measured: measured[n.id] })),
    [graph.nodes, lang, highlight, selected, measured],
  );
  const edges = useMemo(() => graph.edges.map((e) => toFlowEdge(e, flow)), [graph.edges, flow]);
  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);

  const onNodesChange = useCallback(
    (changes: NodeChangeset<GameFlowNode>) => {
      // Заблокированные уровнем блоки удалить нельзя.
      for (const c of changes.toArray()) if (c.type === 'remove' && byId.get(c.id)?.locked) changes.remove(c);
      let structural = false;
      for (const c of changes.toArray()) {
        if (c.type === 'select' && c.selected) setSelected(c.id);
        if (c.type === 'position' || c.type === 'remove' || c.type === 'add' || c.type === 'replace') structural = true;
      }
      const dims = changes.toArray().filter((c) => c.type === 'dimensions' && c.dimensions);
      if (dims.length) {
        setMeasured((m) => {
          const next = { ...m };
          for (const d of dims) if (d.type === 'dimensions' && d.dimensions) next[d.id] = d.dimensions;
          return next;
        });
      }
      if (!structural) return;
      const next = changes.applyTo(nodes);
      const ids = new Set(next.map((n) => n.id));
      onChange({
        nodes: next.map((fn) => ({ ...byId.get(fn.id)!, position: fn.position })),
        edges: graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
      });
    },
    [nodes, byId, graph.edges, onChange],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset) => {
      const next = changes.applyTo(edges);
      const keep = new Set(next.map((e) => e.id));
      onChange({ nodes: graph.nodes, edges: graph.edges.filter((e) => keep.has(e.id)) });
    },
    [edges, graph, onChange],
  );

  const isValidConnection = useCallback(
    (c: Connection | Edge) => isValidLink(graph, c.source, c.sourceHandle ?? 'out', c.target, c.targetHandle ?? 'in'),
    [graph],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const next = linkNodes(graph, c.source, c.sourceHandle ?? 'out', c.target);
      if (next !== graph) onChange(next);
    },
    [graph, onChange],
  );

  const addNode = useCallback(
    (type: NodeType, position?: { x: number; y: number }) => {
      const def = CATALOG[type];
      const data = { ...def.defaults(), ...(nodeDefaults?.[type] ?? {}) };
      if (type === 'tool' && tools.length && !tools.includes(data.tool)) data.tool = tools[0];
      if (type === 'mcp' && servers.length && !servers.includes(data.server)) data.server = servers[0];
      if (type === 'agent') data.name = `agent${graph.nodes.filter((n) => n.type === 'agent').length + 1}`;
      if (forcedTemperature !== undefined && 'temperature' in data) data.temperature = forcedTemperature;
      const pos = position ?? { x: 120 + (graph.nodes.length % 5) * 60, y: 260 + (graph.nodes.length % 4) * 50 };
      const n: GNode = { id: newId(type), type, position: pos, data };
      onChange({ nodes: [...graph.nodes, n], edges: graph.edges });
      setSelected(n.id);
    },
    [graph, onChange, tools, servers, forcedTemperature, nodeDefaults],
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('application/agent-node') as NodeType;
      if (!type || !CATALOG[type]) return;
      addNode(type, rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    [addNode, rf],
  );

  // Delete/Backspace удаляет выделенный узел (кроме заблокированных) — это делает сам React Flow.
  const sel = selected ? byId.get(selected) : undefined;
  const slots = sel?.type === 'agent' ? graph.edges.filter((e) => e.target === sel.id && e.sourceHandle === 'attach' && ['tool', 'mcp'].includes(byId.get(e.source)?.type ?? '')).length : 0;

  return (
    <div className="graph-editor" style={{ height: graph.nodes.length >= 10 ? 700 : 580 }}>
      <div className="palette" aria-label={t('graph.palette')}>
        <h3 className="h-small">{t('graph.palette')}</h3>
        {palette.length === 0 && <p className="muted small">—</p>}
        {palette.map((type) => (
          <button
            key={type}
            type="button"
            className="palette-item"
            draggable
            onDragStart={(e) => e.dataTransfer.setData('application/agent-node', type)}
            onClick={() => addNode(type)}
            title={tr(CATALOG[type].description, lang)}
            style={{ borderLeftColor: CATALOG[type].color }}
            data-testid={`palette-${type}`}
          >
            <span aria-hidden>{CATALOG[type].icon}</span> {tr(CATALOG[type].label, lang)}
          </button>
        ))}
        <p className="muted small">{t('graph.paletteHint')}</p>
        <p className="muted small">{t('graph.connections')}</p>
      </div>
      <div className="canvas" ref={wrapper} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onPaneClick={() => setSelected(undefined)}
          onNodeClick={(_, n) => setSelected(n.id)}
          fitView
          fitViewOptions={{ padding: 0.12, minZoom: 0.6, maxZoom: 1.1 }}
          minZoom={0.3}
          deleteKeyCode={['Delete', 'Backspace']}
          proOptions={{ hideAttribution: false }}
        >
          <Background gap={16} />
          <ZoomControls />
        </ReactFlow>
      </div>
      <Inspector
        node={sel}
        graph={graph}
        onLink={(handle, targetId) => sel && onChange(linkNodes(graph, sel.id, handle, targetId))}
        onUnlink={(edgeId) => onChange(unlink(graph, edgeId))}
        lang={lang}
        tools={tools}
        servers={servers}
        slots={sel?.type === 'agent' ? slots : undefined}
        forcedTemperature={forcedTemperature}
        onChange={(data) => sel && onChange({ nodes: graph.nodes.map((n) => (n.id === sel.id ? { ...n, data } : n)), edges: graph.edges })}
        onDelete={() => sel && !sel.locked && onChange({ nodes: graph.nodes.filter((n) => n.id !== sel.id), edges: graph.edges.filter((e) => e.source !== sel.id && e.target !== sel.id) })}
        onDuplicate={() => {
          if (!sel) return;
          const copy: GNode = { id: newId(sel.type), type: sel.type, position: { x: sel.position.x + 40, y: sel.position.y + 60 }, data: { ...sel.data } };
          if (copy.type === 'agent') copy.data.name = `${sel.data.name}_2`;
          // У копии те же входы, что у оригинала (удобно для параллельных веток).
          const inEdges = graph.edges.filter((e) => e.target === sel.id && e.sourceHandle !== 'attach').map((e) => ({ ...e, id: newId('e'), target: copy.id }));
          onChange({ nodes: [...graph.nodes, copy], edges: [...graph.edges, ...inEdges] });
          setSelected(copy.id);
        }}
      />
    </div>
  );
}

export function GraphEditor(props: GraphEditorProps) {
  return (
    <ReactFlowProvider>
      <EditorInner {...props} />
    </ReactFlowProvider>
  );
}

export function toolLabel(name: string, lang: Lang): string {
  const s = toolSpec(name);
  return s ? `${name} — ${s.description[lang]}${s.risky ? ' ⚠️' : ''}` : name;
}
