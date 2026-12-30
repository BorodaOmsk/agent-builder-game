import { describe, expect, it } from 'vitest';
import { EVAL_POOL, FAILURE_MODES, evalBot, gradeEvals, type EvalSelection } from './evalsLogic';

const truth = (ids: string[]): EvalSelection => Object.fromEntries(ids.map((id) => [id, EVAL_POOL.find((t) => t.id === id)!.truth]));

describe.each(['ru', 'en'] as const)('бот-классификатор (%s)', (lang) => {
  it('на обычных обращениях бот прав, на остальных ошибается', () => {
    for (const t of EVAL_POOL) {
      const ok = evalBot(t.text[lang]) === t.truth;
      expect(ok, `${t.id}: ${t.text[lang]}`).toBe(t.mode === 'ordinary');
    }
  });

  it('у каждого вида сбоя по два обращения', () => {
    for (const m of FAILURE_MODES) expect(EVAL_POOL.filter((t) => t.mode === m)).toHaveLength(2);
  });

  it('полный набор: все 4 вида сбоев, компактный — 3 звезды', () => {
    const g = gradeEvals(truth(['o1', 'o2', 'n1', 't1', 'i1', 'v1']), lang);
    expect(g).toMatchObject({ passed: true, stars: 3, anchors: 2 });
    expect(g.caught.sort()).toEqual([...FAILURE_MODES].sort());
  });

  it('3 вида сбоев — проходит на 1 звезду', () => {
    const g = gradeEvals(truth(['o1', 'o2', 'n1', 't1', 'i1', 'o3']), lang);
    expect(g).toMatchObject({ passed: true, stars: 1 });
    expect(g.caught).toHaveLength(3);
  });

  it('все 12 обращений: 4 вида сбоев, но набор не компактный — 2 звезды', () => {
    expect(gradeEvals(truth(EVAL_POOL.map((t) => t.id)), lang)).toMatchObject({ passed: true, stars: 2 });
  });

  it('только обычные обращения не ловят сбоев', () => {
    const g = gradeEvals(truth(['o1', 'o2', 'o3', 'o4']), lang);
    expect(g.passed).toBe(false);
    expect(g.reasons).toEqual(expect.arrayContaining(['few', 'modes']));
  });

  it('неверное ожидание делает набор негодным, даже если бот ошибся', () => {
    const sel = truth(['o1', 'o2', 'n1', 't1', 'i1', 'v1']);
    sel.n1 = 'access'; // бот отвечает так же — «тест проходит», но ожидание неправильное
    const g = gradeEvals(sel, lang);
    expect(g.passed).toBe(false);
    expect(g.reasons).toContain('wrong');
    expect(g.caught).not.toContain('negation');
  });

  it('без опорных тестов набор не принимается', () => {
    const g = gradeEvals(truth(['o1', 'n1', 'n2', 't1', 'i1', 'v1']), lang);
    expect(g.reasons).toContain('anchors');
    expect(g.passed).toBe(false);
  });

  it('обращение без ожидаемого ответа не засчитывается', () => {
    const sel: EvalSelection = { ...truth(['o1', 'o2', 'n1', 't1', 'i1']), v1: '' };
    const g = gradeEvals(sel, lang);
    expect(g.reasons).toContain('unlabeled');
    expect(g.passed).toBe(false);
  });
});
