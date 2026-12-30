/** Аудит 2: английские промпты в русском интерфейсе, обход песочницы, «подсмотренное» решение. */
import { writeFileSync } from 'node:fs';
import { compileJs, makeApi } from '../src/engine/api';
import { runLevel } from '../src/engine/runner';
import type { Env } from '../src/engine/types';
import { levelById } from '../src/levels';
import { graph } from '../src/levels/helpers';
import { resolve } from '../src/levels/types';

const out: string[] = [];

// 1. L10: игрок пишет промпты по-английски, интерфейс русский
const en = (p: string) => p;
const g10 = graph(
  [
    ['in', 'input', 0, 0],
    ['ex', 'llm', 200, 0, { prompt: en('Extract fields and return JSON with fields key, priority, category:\n{{input}}') }],
    ['reply', 'llm', 400, 0, { prompt: en('Write a reply to the customer using this data:\n{{input}}') }],
    ['out', 'output', 600, 0],
  ],
  [['in', 'ex'], ['ex', 'reply'], ['reply', 'out']],
);
for (const ui of ['ru', 'en'] as const) {
  const r = runLevel(levelById('l10')!, { kind: 'graph', graph: g10 }, ui);
  out.push(`L10 english prompts, UI=${ui}: pass=${r.passed} :: ${r.cases[0].output.slice(0, 120)} :: failed=${r.cases[0].checks.filter((c) => !c.ok).map((c) => c.label).join('|')}`);
}

// 2. Песочница JS: можно ли дотянуться до fetch через конструктор?
const api = makeApi(() => ({}) as Env);
const solve = compileJs("function solve(){ return typeof (function(){}).constructor('return globalThis')().fetch; }", api);
out.push(`sandbox escape: typeof fetch via Function constructor = ${solve('')}`);

// 3. «Показать решение» даёт 3 звезды без штрафа
const l = levelById('l10')!;
const ref = runLevel(l, { kind: 'graph', graph: resolve(l.reference!.graph!, 'ru') }, 'ru');
out.push(`copy reference: stars=${ref.stars}`);

writeFileSync('scripts/probe2.txt', out.join('\n'), 'utf8');
