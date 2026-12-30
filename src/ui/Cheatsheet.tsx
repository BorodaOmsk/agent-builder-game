import { useTranslation } from 'react-i18next';
import { tr, type L10n } from '../core/types';
import { LEVELS } from '../levels';
import { hrefOf } from '../router';
import { useProgress } from '../store/progress';

const s = (ru: string, en: string): L10n => ({ ru, en });

interface Step {
  question: L10n;
  yes: L10n;
  levels: string[];
}

/** Дерево выбора архитектуры: от самого простого решения к сложному. */
const STEPS: Step[] = [
  {
    question: s('Хватает одного вызова модели с хорошим промптом?', 'Is one model call with a good prompt enough?'),
    yes: s('Остановитесь на нём. Роль, правила, примеры, формат ответа.', 'Stop there. Role, rules, examples, answer format.'),
    levels: ['l06', 'l07', 'l08', 'l09'],
  },
  {
    question: s('Модели не хватает фактов компании или свежих данных?', 'Does the model lack company facts or fresh data?'),
    yes: s('Факты из документов — через RAG. Текущее состояние и точные расчёты — через инструменты. Дообучение — только для стиля и формы.', 'Facts from documents come via RAG. Current state and exact calculations come via tools. Fine-tuning is only for style and form.'),
    levels: ['l18', 'tuning', 'l14'],
  },
  {
    question: s('Путь решения известен заранее?', 'Is the solution path known in advance?'),
    yes: s('Соберите workflow: цепочку, проверки, маршрутизатор, параллельные ветки. Если выбор можно записать как if, пусть его делает код.', 'Build a workflow: a chain, checks, a router, parallel branches. If a choice can be written as an if, let code make it.'),
    levels: ['l10', 'l11', 'l12', 'l13', 'simple'],
  },
  {
    question: s('Число шагов заранее неизвестно и нужно действовать в системах?', 'Is the number of steps unknown and do you need to act in systems?'),
    yes: s('Нужен агент: модель в цикле с инструментами, лимитом шагов и памятью.', 'You need an agent: a model in a loop with tools, a step limit and memory.'),
    levels: ['l15', 'l16', 'l17'],
  },
  {
    question: s('Агент путается: слишком много инструментов и инструкций?', 'Is the agent confused by too many tools and instructions?'),
    yes: s('Сначала наведите порядок в контексте: только нужные инструменты, навыки вместо огромного промпта, понятные описания.', 'First tidy up the context: only the needed tools, skills instead of a huge prompt, clear descriptions.'),
    levels: ['tooldesign', 'contextEng', 'skills'],
  },
  {
    question: s('Одному агенту всё равно тесно: не помещается контекст, нужны разные специалисты, подзадачи независимы?', 'Is one agent still stretched: the context does not fit, different specialists are needed, subtasks are independent?'),
    yes: s('Соберите команду: оркестратор, супервизор или handoff. Сравните цену с одиночкой.', 'Build a team: an orchestrator, a supervisor or a handoff. Compare the cost with a single agent.'),
    levels: ['l24', 'l25', 'l26', 'teamcost'],
  },
  {
    question: s('Задача идёт часами и не помещается в одну сессию?', 'Does the task take hours and not fit into one session?'),
    yes: s('Нужна обвязка: план в начале, файл прогресса между сменами, независимый оценщик.', 'You need a harness: a plan at the start, a progress file between shifts, an independent evaluator.'),
    levels: ['longrun'],
  },
];

const ALWAYS: { text: L10n; levels: string[] }[] = [
  { text: s('Набор тестов (evals) до запуска и после каждого изменения', 'A test set (evals) before launch and after every change'), levels: ['evals'] },
  { text: s('Фильтры на входе и выходе, секреты не в промпте', 'Input and output filters, no secrets in prompts'), levels: ['l20', 'l21'] },
  { text: s('Подтверждение человеком для необратимых действий', 'Human approval for irreversible actions'), levels: ['l22'] },
  { text: s('Трассировка, лимиты шагов и бюджета', 'Tracing, step and budget limits'), levels: ['l16', 'l23'] },
];

function LevelLinks({ ids, lang }: { ids: string[]; lang: 'ru' | 'en' }) {
  const levels = ids.map((id) => LEVELS.find((l) => l.id === id)).filter((l) => l !== undefined);
  return (
    <span className="muted small">
      {levels.map((l, i) => (
        <span key={l.id}>
          {i > 0 && ' · '}
          <a href={hrefOf({ name: 'level', id: l.id })}>
            {l.num}. {tr(l.title, lang)}
          </a>
        </span>
      ))}
    </span>
  );
}

export function Cheatsheet() {
  const { t } = useTranslation();
  const lang = useProgress((st) => st.lang);
  return (
    <section className="about cheatsheet" aria-labelledby="cheatsheet-title" data-testid="cheatsheet">
      <h1 id="cheatsheet-title">{t('cheatsheet.title')}</h1>
      <p>{t('cheatsheet.intro')}</p>
      <ol className="decision-tree">
        {STEPS.map((st, i) => (
          <li key={i} className="decision">
            <p className="decision-q">
              <strong>{tr(st.question, lang)}</strong>
            </p>
            <p>
              <span className="yes">{t('cheatsheet.yes')}</span> {tr(st.yes, lang)}
            </p>
            <LevelLinks ids={st.levels} lang={lang} />
            {i < STEPS.length - 1 && <p className="no muted small">{t('cheatsheet.no')}</p>}
          </li>
        ))}
      </ol>
      <h2>{t('cheatsheet.always')}</h2>
      <ul>
        {ALWAYS.map((a, i) => (
          <li key={i}>
            {tr(a.text, lang)} <LevelLinks ids={a.levels} lang={lang} />
          </li>
        ))}
      </ul>
      <p className="muted small">{t('cheatsheet.source')}</p>
    </section>
  );
}
