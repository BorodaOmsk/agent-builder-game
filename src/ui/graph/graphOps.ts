/**
 * Операции над графом, общие для мыши (React Flow) и для меню «Соединения» в инспекторе:
 * проверка допустимости связи и её создание. Меню нужно клавиатуре, телефону и новичкам,
 * которым трудно попасть мышью в маленькую точку соединения.
 */
import { CATALOG } from '../../engine/catalog';
import type { GEdge, GNode, Graph } from '../../engine/types';

export interface OutHandle {
  handle: string;
  kind: 'flow' | 'attach' | 'team' | 'handoff';
}

export function outputHandlesOf(node: GNode): OutHandle[] {
  const def = CATALOG[node.type];
  const list: OutHandle[] = def.outputs(node.data).map((h) => ({ handle: h, kind: 'flow' as const }));
  if (def.attach) list.push({ handle: 'attach', kind: 'attach' });
  if (def.team) list.push({ handle: 'team', kind: 'team' });
  if (def.handoff) list.push({ handle: 'handoff', kind: 'handoff' });
  return list;
}

export function targetHandleFor(sourceHandle: string): 'in' | 'tools' {
  return sourceHandle === 'attach' ? 'tools' : 'in';
}

export function isValidLink(graph: Graph, sourceId: string, sourceHandle: string, targetId: string, targetHandle?: string): boolean {
  const src = graph.nodes.find((n) => n.id === sourceId);
  const tgt = graph.nodes.find((n) => n.id === targetId);
  if (!src || !tgt || src.id === tgt.id) return false;
  const sh = sourceHandle || 'out';
  const th = targetHandle ?? targetHandleFor(sh);
  if (!outputHandlesOf(src).some((o) => o.handle === sh)) return false;
  if (graph.edges.some((e) => e.source === sourceId && e.target === targetId && (e.sourceHandle ?? 'out') === sh && (e.targetHandle ?? 'in') === th)) return false;
  if (sh === 'attach') return tgt.type === 'agent' && th === 'tools';
  if (th === 'tools') return false;
  if (sh === 'team') return (tgt.type === 'agent' || tgt.type === 'llm') && th === 'in';
  if (sh === 'handoff') return tgt.type === 'agent' && th === 'in';
  return th === 'in' && CATALOG[tgt.type].hasIn;
}

/** Блоки, к которым можно подключить данный выход. */
export function validTargets(graph: Graph, sourceId: string, sourceHandle: string): GNode[] {
  return graph.nodes.filter((n) => isValidLink(graph, sourceId, sourceHandle, n.id));
}

let linkCounter = 0;

export function linkNodes(graph: Graph, sourceId: string, sourceHandle: string, targetId: string): Graph {
  if (!isValidLink(graph, sourceId, sourceHandle, targetId)) return graph;
  linkCounter++;
  const edge: GEdge = {
    id: `e_${Date.now().toString(36)}${linkCounter}`,
    source: sourceId,
    target: targetId,
    sourceHandle,
    targetHandle: targetHandleFor(sourceHandle),
  };
  return { nodes: graph.nodes, edges: [...graph.edges, edge] };
}

export function unlink(graph: Graph, edgeId: string): Graph {
  return { nodes: graph.nodes, edges: graph.edges.filter((e) => e.id !== edgeId) };
}
