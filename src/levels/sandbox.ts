import { ALL_NODE_TYPES } from '../engine/catalog';
import { MCP_SERVERS, TOOLS } from '../core/world';
import { graph, has, noError, t } from './helpers';
import type { LevelDef } from './types';

export interface SandboxSpec {
  tests: { id: string; input: string; expect?: string }[];
}

export const DEFAULT_SANDBOX: SandboxSpec = {
  tests: [
    { id: '1', input: 'Какой статус задачи SUP-101?', expect: 'SUP-101' },
    { id: '2', input: 'Как сбросить пароль?', expect: 'KB-2' },
  ],
};

/** Свободный режим: палитра без ограничений, тесты задаёт игрок. */
export function sandboxLevel(spec: SandboxSpec): LevelDef {
  return {
    id: 'sandbox',
    num: 0,
    module: -1,
    kind: 'graph',
    title: t('Песочница', 'Sandbox'),
    goal: t('Собирайте что угодно. Тесты и ожидаемые фрагменты ответа задаёте вы.', 'Build anything. You define the tests and expected answer fragments.'),
    theory: t('Свободный режим: все блоки, инструменты и MCP-серверы доступны.', 'Free mode: all blocks, tools and MCP servers are available.'),
    hints: [],
    graph: {
      palette: ALL_NODE_TYPES.filter((n) => n !== 'input' && n !== 'output'),
      tools: TOOLS.map((x) => x.name),
      servers: [...MCP_SERVERS],
      initial: graph(
        [
          ['in', 'input', 0, 140],
          ['llm', 'llm', 280, 140, { prompt: 'Ответь на вопрос:\n{{input}}' }],
          ['out', 'output', 600, 140],
        ],
        [['in', 'llm'], ['llm', 'out']],
      ),
    },
    tests: spec.tests.map((x) => ({
      id: x.id,
      input: x.input,
      checks: x.expect ? [noError, has(t(`ответ содержит «${x.expect}»`, `answer contains "${x.expect}"`), x.expect)] : [noError],
    })),
    reference: {},
  };
}
