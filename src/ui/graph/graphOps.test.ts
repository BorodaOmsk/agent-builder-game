import { describe, expect, it } from 'vitest';
import { graph } from '../../levels/helpers';
import { isValidLink, linkNodes, outputHandlesOf, unlink, validTargets } from './graphOps';

const g = graph(
  [
    ['in', 'input', 0, 0],
    ['llm', 'llm', 200, 0],
    ['agent', 'agent', 400, 0],
    ['tool', 'tool', 400, 200],
    ['gate', 'gate', 200, 200],
    ['out', 'output', 600, 0],
  ],
  [['in', 'llm']],
);

describe('соединения блоков', () => {
  it('выходы блока: поток, подключение, команда, передача', () => {
    expect(outputHandlesOf(g.nodes.find((n) => n.id === 'gate')!).map((o) => o.handle)).toEqual(['pass', 'fail']);
    expect(outputHandlesOf(g.nodes.find((n) => n.id === 'tool')!).map((o) => o.handle)).toEqual(['out', 'attach']);
    expect(outputHandlesOf(g.nodes.find((n) => n.id === 'agent')!).map((o) => o.handle)).toEqual(['out', 'handoff']);
  });

  it('поток нельзя вести во «Вход» и в самого себя, дубликаты отклоняются', () => {
    expect(isValidLink(g, 'llm', 'out', 'in')).toBe(false);
    expect(isValidLink(g, 'llm', 'out', 'llm')).toBe(false);
    expect(isValidLink(g, 'in', 'out', 'llm')).toBe(false); // уже есть
    expect(isValidLink(g, 'llm', 'out', 'out')).toBe(true);
  });

  it('инструмент подключается только к агенту', () => {
    expect(isValidLink(g, 'tool', 'attach', 'agent')).toBe(true);
    expect(isValidLink(g, 'tool', 'attach', 'llm')).toBe(false);
    expect(validTargets(g, 'tool', 'attach').map((n) => n.id)).toEqual(['agent']);
  });

  it('linkNodes добавляет связь, unlink удаляет', () => {
    const g2 = linkNodes(g, 'tool', 'attach', 'agent');
    expect(g2.edges).toHaveLength(2);
    expect(g2.edges[1]).toMatchObject({ source: 'tool', target: 'agent', sourceHandle: 'attach', targetHandle: 'tools' });
    expect(linkNodes(g2, 'tool', 'attach', 'agent')).toBe(g2);
    expect(unlink(g2, g2.edges[1].id).edges).toHaveLength(1);
  });

  it('несуществующий выход отклоняется', () => {
    expect(isValidLink(g, 'llm', 'pass', 'out')).toBe(false);
  });
});
