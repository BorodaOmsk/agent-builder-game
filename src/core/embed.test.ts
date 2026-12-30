import { describe, expect, it } from 'vitest';
import { cosine, embed, rankSemantic, semanticSearch, SEMANTIC_THRESHOLD } from './embed';
import { searchKb } from './world';
import { EMB_QUERIES, gradeEmbeddings } from '../levels/widgetLogic';

describe('учебные эмбеддинги', () => {
  it('косинус: одинаковые векторы — 1, ортогональные — 0, нулевой — 0', () => {
    expect(cosine([1, 2], [1, 2])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });

  it('запросы со схожим смыслом получают близкие векторы', () => {
    expect(cosine(embed('забыл пароль'), embed('не помню логин'))).toBeGreaterThan(0.9);
    expect(cosine(embed('забыл пароль'), embed('счёт за лицензии'))).toBe(0);
  });

  for (const lang of ['ru', 'en'] as const) {
    describe(`перефразированные запросы (${lang})`, () => {
      it.each(EMB_QUERIES.map((q) => [q.query[lang], q.answer] as const))('«%s» → %s по смыслу, а поиск по словам молчит', (query, answer) => {
        expect(rankSemantic(query)[0].article.id).toBe(answer);
        expect(semanticSearch(query, 1)[0].article.id).toBe(answer);
        expect(searchKb(query, 3)).toEqual([]);
      });
    });
  }

  it('запрос без известных понятий ничего не находит', () => {
    expect(semanticSearch('погода на завтра', 3)).toEqual([]);
    expect(rankSemantic('погода на завтра')[0].score).toBeLessThan(SEMANTIC_THRESHOLD);
  });

  it('оценка виджета: 4 из 4 — 3 звезды, 3 из 4 — 2, меньше — провал', () => {
    const all = EMB_QUERIES.map((q) => q.answer);
    expect(gradeEmbeddings(all)).toMatchObject({ passed: true, stars: 3 });
    expect(gradeEmbeddings([all[0], all[1], all[2], 'KB-2'])).toMatchObject({ passed: true, stars: 2 });
    expect(gradeEmbeddings([all[0], all[1], 'KB-2', 'KB-2']).passed).toBe(false);
  });
});
