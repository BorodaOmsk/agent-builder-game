/**
 * «Карта местности»: из каких частей состоит агентная система и где каждая часть изучается.
 * Используется на уровне «Карта» (первый уровень игры) и в итогах модулей на карте.
 */
import type { L10n } from '../core/types';

export type PartZone = 'flow' | 'core' | 'attached' | 'build' | 'control';

export interface SystemPart {
  id: string;
  icon: string;
  zone: PartZone;
  title: L10n;
  text: L10n;
  /** Модуль, где часть появляется впервые (для подсветки освоенного). */
  module: number;
  /** Уровни, где часть разбирается. */
  levels: string[];
}

const s = (ru: string, en: string): L10n => ({ ru, en });

export const ZONES: { id: PartZone; title: L10n }[] = [
  { id: 'flow', title: s('Вход и выход', 'Input and output') },
  { id: 'core', title: s('Ядро: агент', 'Core: the agent') },
  { id: 'attached', title: s('Что подключено к агенту', 'What is attached to the agent') },
  { id: 'build', title: s('Как собрана система', 'How the system is assembled') },
  { id: 'control', title: s('Контроль', 'Control') },
];

export const PARTS: SystemPart[] = [
  {
    id: 'request',
    icon: '📥',
    zone: 'flow',
    module: 0,
    levels: ['tut'],
    title: s('Запрос и ответ', 'Request and answer'),
    text: s(
      'Всё начинается с обращения: письма, сообщения в чате, события в системе. На выходе — ответ человеку или действие в системе. Всё остальное на этой схеме стоит между ними.',
      'Everything starts with a request: an email, a chat message, an event in a system. At the end there is an answer to a person or an action in a system. Everything else on this map sits between the two.',
    ),
  },
  {
    id: 'guard',
    icon: '🛡️',
    zone: 'flow',
    module: 4,
    levels: ['l20', 'l21', 'l22'],
    title: s('Защита и человек', 'Protection and a human'),
    text: s(
      'Фильтры в коде на входе и выходе: скрыть персональные данные, отсечь атаки, не выпустить секреты. Рискованные действия подтверждает человек.',
      'Code filters on input and output: hide personal data, stop attacks, keep secrets in. A human approves risky actions.',
    ),
  },
  {
    id: 'model',
    icon: '🧠',
    zone: 'core',
    module: 0,
    levels: ['l01', 'l02', 'l03', 'l04', 'l05'],
    title: s('Модель (LLM)', 'Model (LLM)'),
    text: s(
      'Языковая модель продолжает текст токен за токеном. Она видит только то, что поместилось в окно, и уверенно выдумывает, когда данных нет. Это «мозг» системы, но без памяти и без доступа к вашим системам.',
      'A language model continues text token by token. It sees only what fits into its window and confidently makes things up when it lacks data. It is the "brain" of the system, but with no memory and no access to your systems.',
    ),
  },
  {
    id: 'prompt',
    icon: '✍️',
    zone: 'core',
    module: 1,
    levels: ['l06', 'l07', 'l08', 'l09'],
    title: s('Инструкции (промпт)', 'Instructions (prompt)'),
    text: s(
      'Роль, правила, примеры и формат ответа. Хорошая инструкция — самый дешёвый способ улучшить систему, поэтому с неё начинают.',
      'Role, rules, examples and answer format. A good instruction is the cheapest way to improve a system, so you start there.',
    ),
  },
  {
    id: 'loop',
    icon: '🔁',
    zone: 'core',
    module: 3,
    levels: ['l15', 'l16'],
    title: s('Цикл агента', 'Agent loop'),
    text: s(
      'Агент — это модель в цикле: подумала, вызвала инструмент, посмотрела на результат, решила, что дальше. Нужны лимиты, иначе цикл съест бюджет.',
      'An agent is a model in a loop: it thinks, calls a tool, looks at the result, decides what next. It needs limits, or the loop eats the budget.',
    ),
  },
  {
    id: 'tools',
    icon: '🛠️',
    zone: 'attached',
    module: 3,
    levels: ['l14', 'tooldesign', 'l28'],
    title: s('Инструменты и MCP', 'Tools and MCP'),
    text: s(
      'Функции, которые агент может попросить выполнить: узнать статус в Jira, назначить задачу, посчитать. MCP — стандартный способ подключать целые наборы инструментов.',
      'Functions the agent can ask to run: check a Jira status, assign an issue, calculate. MCP is the standard way to connect whole sets of tools.',
    ),
  },
  {
    id: 'knowledge',
    icon: '📚',
    zone: 'attached',
    module: 0,
    levels: ['emb', 'l18', 'tuning'],
    title: s('База знаний (RAG)', 'Knowledge base (RAG)'),
    text: s(
      'Документы компании, которые находят по смыслу и кладут в запрос. Так модель отвечает по вашим актуальным данным, а не по памяти.',
      'Company documents found by meaning and put into the request. This way the model answers from your current data rather than from memory.',
    ),
  },
  {
    id: 'memory',
    icon: '💾',
    zone: 'attached',
    module: 3,
    levels: ['l17', 'contextEng'],
    title: s('Память и контекст', 'Memory and context'),
    text: s(
      'Модель сама ничего не помнит. Память хранит важное из разговора, а инженерия контекста решает, что именно положить в окно на каждом шаге.',
      'The model remembers nothing by itself. Memory keeps what matters from the conversation, and context engineering decides what exactly goes into the window at each step.',
    ),
  },
  {
    id: 'skills',
    icon: '🎒',
    zone: 'attached',
    module: 5,
    levels: ['skills'],
    title: s('Навыки', 'Skills'),
    text: s(
      'Готовые инструкции для отдельных задач (например, «как оформить возврат»). Агент видит только их краткие описания и загружает полный текст, когда задача подходит.',
      'Ready-made instructions for specific tasks (for example, "how to process a refund"). The agent sees only their short descriptions and loads the full text when a task fits.',
    ),
  },
  {
    id: 'workflow',
    icon: '🧩',
    zone: 'build',
    module: 2,
    levels: ['l10', 'l11', 'l12', 'l13', 'simple'],
    title: s('Шаги и ветки (workflow)', 'Steps and branches (workflow)'),
    text: s(
      'Если путь известен заранее, его записывают схемой: цепочка шагов, проверка, развилка, параллельные ветки. Это предсказуемее и дешевле агента.',
      'If the path is known in advance, you write it down as a diagram: a chain of steps, a check, a fork, parallel branches. It is more predictable and cheaper than an agent.',
    ),
  },
  {
    id: 'team',
    icon: '👥',
    zone: 'build',
    module: 5,
    levels: ['l24', 'l25', 'l26', 'l27', 'longrun', 'teamcost'],
    title: s('Команда агентов', 'A team of agents'),
    text: s(
      'Когда одному агенту тесно, работу делят: оркестратор раздаёт части, супервизор проверяет специалистов, диспетчер переводит на нужного агента. Команда дороже, поэтому её берут, только когда одиночка не справляется.',
      'When one agent is stretched, the work is split: an orchestrator hands out parts, a supervisor checks specialists, a dispatcher hands over to the right agent. A team costs more, so you use it only when a single agent cannot cope.',
    ),
  },
  {
    id: 'quality',
    icon: '🧐',
    zone: 'control',
    module: 4,
    levels: ['l19', 'l23', 'evals'],
    title: s('Качество и метрики', 'Quality and metrics'),
    text: s(
      'Тесты с ожидаемыми ответами, оценщик черновиков, трассировка шагов и учёт цены. Без них нельзя понять, стала система лучше или хуже.',
      'Tests with expected answers, a draft reviewer, step tracing and cost tracking. Without them you cannot tell whether the system got better or worse.',
    ),
  },
];
