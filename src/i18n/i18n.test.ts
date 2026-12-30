import { describe, expect, it } from 'vitest';
import { buildDictionary } from './index';

type Dict = { [key: string]: string | Dict };

function keys(d: Dict, prefix = ''): string[] {
  return Object.entries(d).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`)));
}

function placeholders(s: string): string[] {
  return [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
}

function get(d: Dict, path: string): string {
  return path.split('.').reduce<string | Dict>((a, k) => (a as Dict)[k], d) as string;
}

describe('переводы', () => {
  const ru = buildDictionary('ru');
  const en = buildDictionary('en');

  it('наборы ключей RU и EN совпадают', () => {
    const a = keys(ru).sort();
    const b = keys(en).sort();
    expect(a.filter((k) => !b.includes(k))).toEqual([]);
    expect(b.filter((k) => !a.includes(k))).toEqual([]);
  });

  it('плейсхолдеры {{…}} совпадают в обоих языках', () => {
    for (const k of keys(ru)) expect(placeholders(get(en, k)), k).toEqual(placeholders(get(ru, k)));
  });

  it('нет пустых строк', () => {
    for (const k of keys(ru)) expect(get(ru, k).trim(), `ru ${k}`).not.toBe('');
    for (const k of keys(en)) expect(get(en, k).trim(), `en ${k}`).not.toBe('');
  });
});
