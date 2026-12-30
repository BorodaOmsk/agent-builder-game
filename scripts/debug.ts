/** Отладка одного теста: npx vite-node scripts/debug.ts <levelId> <caseId|*> [ru|en] [reference|initial|naive] → scripts/debug.txt */
import { writeFileSync } from 'node:fs';
import { executeCase } from '../src/engine/runner';
import { levelById } from '../src/levels';
import { resolve } from '../src/levels/types';

const [id, caseId, lang = 'ru', variant = 'reference'] = process.argv.slice(2) as [string, string, 'ru' | 'en', 'reference' | 'initial' | 'naive'];
const level = levelById(id)!;
const pick = (v: any) => resolve(v, lang);
const src =
  level.kind === 'prompt'
    ? variant === 'initial' ? level.prompt!.initial : level[variant]!.prompt!
    : variant === 'initial' ? level.graph!.initial : level[variant]!.graph!;
const sol = level.kind === 'prompt' ? { kind: 'prompt' as const, prompt: pick(src) } : { kind: 'graph' as const, graph: pick(src) };
const lines: string[] = [];
for (const tc of level.tests!.filter((t) => caseId === '*' || t.id === caseId)) {
  const r = executeCase(level, sol as any, tc, lang);
  lines.push(`=== ${tc.id}`);
  for (const e of r.trace) lines.push([e.kind, e.nodeId ?? '', e.agent ?? '', JSON.stringify(e.text).slice(0, 200), e.meta ? JSON.stringify(e.meta) : '', e.cost ?? ''].join(' '));
  lines.push('OUTPUT: ' + r.output + ' ' + (r.error ?? ''));
}
writeFileSync('scripts/debug.txt', lines.join('\n'), 'utf8');
