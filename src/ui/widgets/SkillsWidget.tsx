import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tr } from '../../core/types';
import { SKILLS, SKILL_CALC, SKILL_REQUESTS, gradeSkills, tokensPerRequest, type RouteResult } from '../../levels/skillsLogic';
import type { WidgetProps } from './WidgetHost';

/** «Навыки агента»: сравнение цены и подбор описаний, по которым агент выбирает навык. */
export function SkillsWidget({ lang, onComplete }: WidgetProps) {
  const { t } = useTranslation();
  const [perDay, setPerDay] = useState(1000);
  const [choice, setChoice] = useState<(number | undefined)[]>(SKILLS.map(() => undefined));
  const [attempt, setAttempt] = useState(0);
  const [routes, setRoutes] = useState<RouteResult[] | null>(null);
  const prompt = tokensPerRequest('prompt');
  const skills = tokensPerRequest('skills');
  const cost = (tokens: number) => Math.round(tokens * perDay * SKILL_CALC.pricePerToken).toLocaleString(lang);

  const check = () => {
    const next = attempt + 1;
    setAttempt(next);
    const g = gradeSkills(choice, next);
    setRoutes(g.routes);
    if (g.passed) onComplete(g.stars);
  };

  const skillName = (id: string) => tr(SKILLS.find((x) => x.id === id)!.name, lang);
  return (
    <div className="widget skills-widget">
      <h3 className="h-small">💰 {t('skills.calcTitle')}</h3>
      <label>
        {t('skills.perDay')}: <strong>{perDay.toLocaleString(lang)}</strong>
        <input type="range" min={100} max={10000} step={100} value={perDay} onChange={(e) => setPerDay(Number(e.target.value))} data-testid="skills-per-day" />
      </label>
      <table className="metrics-table">
        <thead>
          <tr>
            <th />
            <th>{t('skills.tokensPerRequest')}</th>
            <th>{t('skills.costPerDay')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('skills.allInPrompt', { n: SKILL_CALC.procedures })}</td>
            <td>{prompt}</td>
            <td>{cost(prompt)}</td>
          </tr>
          <tr>
            <td>{t('skills.asSkills')}</td>
            <td className="ok">{skills}</td>
            <td className="ok">{cost(skills)}</td>
          </tr>
        </tbody>
      </table>

      <h3 className="h-small">🎒 {t('skills.pickTitle')}</h3>
      <p className="muted small">{t('skills.pickHint')}</p>
      {SKILLS.map((sk, i) => (
        <fieldset key={sk.id}>
          <legend>{tr(sk.name, lang)}</legend>
          {sk.options.map((o, j) => (
            <label key={j} className="choice">
              <input
                type="radio"
                name={`skill-${sk.id}`}
                checked={choice[i] === j}
                onChange={() => {
                  setChoice(choice.map((c, k) => (k === i ? j : c)));
                  setRoutes(null);
                }}
                data-testid={`skill-${sk.id}-${j}`}
              />{' '}
              {tr(o.text, lang)}
            </label>
          ))}
        </fieldset>
      ))}
      <button type="button" className="primary" onClick={check} disabled={choice.some((c) => c === undefined)} data-testid="check">
        {t('skills.run')}
      </button>
      {routes && (
        <ol className="quiz" data-testid="skills-routes">
          {routes.map((r) => {
            const req = SKILL_REQUESTS.find((x) => x.id === r.request)!;
            return (
              <li key={r.request} className={r.ok ? 'ok' : 'bad'}>
                {tr(req.text, lang)} →{' '}
                {r.ok
                  ? t('skills.loaded', { name: skillName(r.loaded[0]) })
                  : r.problem === 'none'
                    ? t('skills.none')
                    : r.problem === 'ambiguous'
                      ? t('skills.ambiguous', { names: r.loaded.map(skillName).join(', ') })
                      : t('skills.wrong', { name: skillName(r.loaded[0]) })}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
