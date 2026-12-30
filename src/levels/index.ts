import { CATALOG } from '../engine/catalog';
import { EXTRAS } from './extras';
import { finalLevels } from './final';
import { module0 } from './module0';
import { module1 } from './module1';
import { module2 } from './module2';
import { module3 } from './module3';
import { module4 } from './module4';
import { module5 } from './module5';
import { longrunLevel, overviewLevel, skillsLevel, contextEngLevel, tuningLevel } from './newLevels';
import { resolve, type LevelDef } from './types';

/** Вставляет уровни сразу после уровня с указанным id. */
function after(list: LevelDef[], id: string, ...items: LevelDef[]): LevelDef[] {
  const i = list.findIndex((l) => l.id === id);
  if (i < 0) throw new Error(`level ${id} not found`);
  return [...list.slice(0, i + 1), ...items, ...list.slice(i + 1)];
}

const ORDERED: LevelDef[] = [
  overviewLevel,
  ...module0,
  ...module1,
  ...module2,
  ...after(module3, 'l18', tuningLevel, contextEngLevel),
  ...module4,
  ...after(module5, 'l28', skillsLevel, longrunLevel),
  ...finalLevels,
];

/** Номер уровня — это его позиция на карте. Вставка нового уровня сама сдвигает нумерацию. */
export const LEVELS: LevelDef[] = ORDERED.map((l, i) => ({ ...EXTRAS[l.id], ...l, num: i + 1 }));

export function levelById(id: string): LevelDef | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function nextLevel(id: string): LevelDef | undefined {
  const i = LEVELS.findIndex((l) => l.id === id);
  return i >= 0 ? LEVELS[i + 1] : undefined;
}

const REF = /\{L:(\w+)\}/g;

/** Подставляет номера уровней вместо ссылок `{L:id}`: тексты не ломаются, когда уровни переставляют. */
export function fillRefs(text: string, levels: LevelDef[] = LEVELS): string {
  return text.replace(REF, (_m, id: string) => String(levels.find((l) => l.id === id)?.num ?? '?'));
}

function textsOf(l: LevelDef): string[] {
  const all = [l.title, l.goal, l.theory, ...l.hints, ...(l.story ? [l.story] : []), ...(l.basics ? [l.basics] : []), ...(l.practice ? [l.practice] : []), ...(l.sources ?? []).map((x) => x.title)];
  return all.flatMap((v) => (typeof v === 'string' ? [v] : [v.ru, v.en]));
}

/** Структурная проверка описаний уровней (используется в тестах). */
export function validateLevels(levels: LevelDef[] = LEVELS): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  levels.forEach((l) => {
    if (ids.has(l.id)) errors.push(`${l.id}: duplicate id`);
    ids.add(l.id);
  });
  levels.forEach((l) => {
    for (const lang of ['ru', 'en'] as const) {
      for (const [field, v] of [['title', l.title], ['goal', l.goal], ['theory', l.theory]] as const) {
        const s = typeof v === 'string' ? v : v[lang];
        if (!s || !s.trim()) errors.push(`${l.id}: empty ${field}.${lang}`);
      }
    }
    for (const text of textsOf(l)) {
      for (const m of text.matchAll(REF)) if (!ids.has(m[1])) errors.push(`${l.id}: reference to unknown level ${m[1]}`);
    }
    if (!l.basics || !l.practice || !l.sources?.length) errors.push(`${l.id}: missing basics, practice or sources`);
    for (const x of l.sources ?? []) if (!/^https:\/\//.test(x.url)) errors.push(`${l.id}: source must be https: ${x.url}`);
    if (l.kind === 'widget' && !l.widget) errors.push(`${l.id}: widget kind without widget`);
    if (l.kind === 'prompt' && (!l.prompt || !l.tests?.length || !l.reference?.prompt)) errors.push(`${l.id}: prompt level needs prompt, tests, reference`);
    if (l.kind === 'graph') {
      if (!l.graph || !l.tests?.length || !l.reference?.graph) errors.push(`${l.id}: graph level needs graph, tests, reference`);
      for (const t of l.graph?.palette ?? []) if (!CATALOG[t]) errors.push(`${l.id}: unknown palette type ${t}`);
      const g = l.graph ? resolve(l.graph.initial, 'ru') : undefined;
      if (g && !g.nodes.some((n) => n.type === 'input')) errors.push(`${l.id}: initial graph without input`);
    }
  });
  return errors;
}
