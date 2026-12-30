import type { Lang } from '../core/types';
import { MAX_TOOL_SLOTS } from './agent';
import { L } from './env';
import { nodeName } from './interpreter';
import { isAttachEdge, type Graph } from './types';

/** Статическая проверка графа до запуска. Возвращает список понятных игроку проблем. */
export function validateGraph(graph: Graph, lang: Lang): string[] {
  const errors: string[] = [];
  const ids = new Set(graph.nodes.map((n) => n.id));
  const inputs = graph.nodes.filter((n) => n.type === 'input');
  const outputs = graph.nodes.filter((n) => n.type === 'output');
  if (inputs.length !== 1) errors.push(L(lang, 'Нужен ровно один узел «Вход».', 'Exactly one Input node is required.'));
  if (!outputs.length) errors.push(L(lang, 'Добавьте узел «Выход».', 'Add an Output node.'));
  for (const e of graph.edges) {
    if (!ids.has(e.source) || !ids.has(e.target)) errors.push(L(lang, `Ребро ${e.id} ведёт к несуществующему узлу.`, `Edge ${e.id} points to a missing node.`));
  }
  for (const n of graph.nodes) {
    if (n.type !== 'agent') continue;
    const slots = graph.edges.filter((e) => e.target === n.id && e.sourceHandle === 'attach').filter((e) => {
      const src = graph.nodes.find((x) => x.id === e.source);
      return src?.type === 'tool' || src?.type === 'mcp';
    }).length;
    if (slots > MAX_TOOL_SLOTS)
      errors.push(L(lang, `У агента «${nodeName(n)}» ${slots} инструментов — максимум ${MAX_TOOL_SLOTS} слота.`, `Agent "${nodeName(n)}" has ${slots} tools — max ${MAX_TOOL_SLOTS} slots.`));
  }
  // Достижимость выхода по потоку данных
  if (inputs.length === 1 && outputs.length) {
    const flow = graph.edges.filter((e) => !isAttachEdge(e));
    const seen = new Set<string>([inputs[0].id]);
    const stack = [inputs[0].id];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const e of flow) if (e.source === cur && !seen.has(e.target)) {
        seen.add(e.target);
        stack.push(e.target);
      }
    }
    if (!outputs.some((o) => seen.has(o.id))) errors.push(L(lang, 'От «Входа» нет пути до «Выхода».', 'There is no path from Input to Output.'));
  }
  return errors;
}
