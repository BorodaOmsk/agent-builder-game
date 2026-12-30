/** Выгрузка всех текстов уровней для ревью: scripts/texts.<lang>.md */
import { writeFileSync } from 'node:fs';
import { tr, type Lang } from '../src/core/types';
import { LEVELS, fillRefs } from '../src/levels';
import { MODULES } from '../src/levels/types';

for (const lang of ['ru', 'en'] as Lang[]) {
  const out: string[] = [];
  for (const m of MODULES) {
    out.push(`\n\n# МОДУЛЬ ${m.id}. ${tr(m.title, lang)}\n> ${tr(m.story, lang)}`);
    for (const l of LEVELS.filter((x) => x.module === m.id)) {
      const theory = fillRefs(tr(l.theory, lang));
      const words = theory.split(/\s+/).filter(Boolean).length;
      out.push(`\n\n## [${l.id}] ${l.num}. ${tr(l.title, lang)}  (${l.kind}${l.widget ? ':' + l.widget : ''}, теория ${words} слов)`);
      if (l.story) out.push(`STORY: ${tr(l.story, lang)}`);
      out.push(`GOAL: ${fillRefs(tr(l.goal, lang))}`);
      out.push(`THEORY:\n${theory}`);
      l.hints.forEach((h, i) => out.push(`HINT ${i + 1}: ${fillRefs(tr(h, lang))}`));
      if (l.graph) out.push(`PALETTE: ${l.graph.palette.join(', ')}`);
      if (l.tests) out.push(`TESTS: ${l.tests.length}`);
      if (l.stars) out.push(`STARS: ${JSON.stringify(l.stars)}`);
    }
  }
  writeFileSync(`scripts/texts.${lang}.md`, out.join('\n'));
}
console.log('ok');
