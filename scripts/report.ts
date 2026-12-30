/**
 * Отчёт по эталонным и начальным решениям всех уровней: прохождение, звёзды, метрики.
 * Запуск: npx vite-node scripts/report.ts  → scripts/report.json
 * Нужен авторам уровней для подбора порогов звёзд.
 */
import { writeFileSync } from 'node:fs';
import { runLevel, type Solution } from '../src/engine/runner';
import { LEVELS } from '../src/levels';
import { resolve } from '../src/levels/types';

const out: any[] = [];
for (const lang of ['ru', 'en'] as const) {
  for (const level of LEVELS.filter((l) => l.kind !== 'widget')) {
    const mk = (v: any): Solution | undefined =>
      v === undefined ? undefined : level.kind === 'prompt' ? { kind: 'prompt', prompt: resolve(v, lang) } : { kind: 'graph', graph: resolve(v, lang) };
    const variants: [string, Solution | undefined][] = [
      ['reference', mk(level.kind === 'prompt' ? level.reference?.prompt : level.reference?.graph)],
      ['initial', mk(level.kind === 'prompt' ? level.prompt?.initial : level.graph?.initial)],
      ['naive', mk(level.kind === 'prompt' ? level.naive?.prompt : level.naive?.graph)],
    ];
    for (const [name, sol] of variants) {
      if (!sol) continue;
      const r = runLevel(level, sol, lang);
      out.push({
        lang,
        level: level.id,
        variant: name,
        passed: r.passed,
        stars: r.stars,
        totals: r.totals,
        perCase: r.cases.map((c) => ({ id: c.id, passed: c.passed, cost: c.metrics.cost, tokens: c.metrics.tokens, err: c.error, failed: c.checks.filter((x) => !x.ok).map((x) => x.label), out: c.output.slice(0, 300) })),
      });
    }
  }
}
writeFileSync(new URL('./report.json', import.meta.url), JSON.stringify(out, null, 1), 'utf8');
const lines = out.map(
  (e) =>
    `${e.lang} ${e.level} ${e.variant} pass=${e.passed} st=${e.stars} tok=${e.totals.tokens} cost=${e.totals.cost} llm=${e.totals.llmCalls} ` +
    e.perCase
      .filter((c: any) => !c.passed)
      .map((c: any) => `[${c.id}: ${c.failed.join('|')} :: ${c.out} ${c.err ?? ''}]`)
      .join(' ') +
    ' costs=' + e.perCase.map((c: any) => c.cost).join(','),
);
writeFileSync(new URL('./summary.txt', import.meta.url), lines.join('\n'), 'utf8');
console.log('ok', out.length);
