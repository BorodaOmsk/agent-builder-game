/** Ревью понятности: длинные предложения и непереведённые термины в текстах уровней (RU). */
import { tr } from '../src/core/types';
import { LEVELS, fillRefs } from '../src/levels';

const LONG = 28;
const report: string[] = [];
let total = 0;
for (const l of LEVELS) {
  const parts: [string, string][] = [
    ['goal', tr(l.goal, 'ru')],
    ['theory', tr(l.theory, 'ru')],
    ['basics', l.basics ? tr(l.basics, 'ru') : ''],
    ['practice', l.practice ? tr(l.practice, 'ru') : ''],
    ...l.hints.map((h, i) => [`hint${i + 1}`, tr(h, 'ru')] as [string, string]),
  ];
  for (const [field, raw] of parts) {
    const text = fillRefs(raw).replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, 'X');
    for (const sentence of text.split(/(?<=[.!?])\s+|\n/)) {
      const words = sentence.split(/\s+/).filter((w) => /[a-zа-яё]/i.test(w)).length;
      total++;
      if (words > LONG) report.push(`${l.id}.${field} (${words} слов): ${sentence.trim().slice(0, 160)}`);
    }
  }
}
console.log(`предложений: ${total}, длиннее ${LONG} слов: ${report.length}`);
console.log(report.join('\n'));
