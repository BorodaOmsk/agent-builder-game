/** Уровни, добавленные после ревью по мировому опыту: карта системы, выбор способа улучшения, контекст, навыки, долгие задачи. */
import { t } from './helpers';
import type { LevelDef } from './types';

export const overviewLevel: LevelDef = {
  id: 'overview',
  num: 0,
  module: 0,
  kind: 'widget',
  widget: 'overview',
  title: t('Карта: из чего состоит агентная система', 'The map: what an agent system is made of'),
  goal: t(
    'Откройте каждую часть схемы и посмотрите, на каких уровнях она разбирается. Это ваш маршрут по игре.',
    'Open every part of the diagram and see which levels cover it. This is your route through the game.',
  ),
  theory: t(
    `## Сначала целое, потом детали

Агентная система — это не одна «умная программа», а несколько частей, и у каждой своя работа:

- **модель** пишет текст, но ничего не помнит и не видит ваших систем;
- **инструкции** говорят ей, кем быть и как отвечать;
- **инструменты**, **база знаний** и **память** дают ей настоящие данные;
- **цикл агента** позволяет действовать по шагам;
- **защита**, **тесты** и **метрики** не дают системе навредить и показывают, работает ли она.

Игра идёт от простого к сложному: сначала одна модель, потом промпт, потом схемы из нескольких шагов, потом агент с инструментами, потом качество и безопасность, в конце команда агентов. Каждый модуль добавляет на схему новые части.

В конце каждого модуля на карте есть «Итог модуля»: там видно, какие части вы уже освоили, и три вопроса на закрепление.`,
    `## The whole first, then the details

An agent system is not one "smart program" but several parts, each with its own job:

- the **model** writes text but remembers nothing and cannot see your systems;
- **instructions** tell it who to be and how to answer;
- **tools**, a **knowledge base** and **memory** give it real data;
- the **agent loop** lets it act step by step;
- **protection**, **tests** and **metrics** keep the system from doing harm and show whether it works.

The game goes from simple to complex: first a single model, then the prompt, then multi-step diagrams, then an agent with tools, then quality and safety, and finally a team of agents. Every module adds new parts to the diagram.

At the end of each module the map has a "Module recap": it shows which parts you have mastered and asks three review questions.`,
  ),
  hints: [t('Кликните по каждой плитке схемы: пройденные отмечаются галочкой.', 'Click every tile of the diagram: visited ones get a check mark.')],
};

export const tuningLevel: LevelDef = {
  id: 'tuning',
  num: 0,
  module: 3,
  kind: 'widget',
  widget: 'tuning',
  title: t('Промпт, RAG или дообучение', 'Prompt, RAG or fine-tuning'),
  goal: t(
    'Для каждой ситуации выберите самый подходящий способ улучшить бота. Нужно хотя бы 4 правильных ответа из 6.',
    'For each situation pick the best way to improve the bot. You need at least 4 correct answers out of 6.',
  ),
  theory: t(
    `## Четыре способа сделать систему лучше

Частый вопрос: «а может, просто дообучить модель на наших данных?». Обычно нет. Способы идут от дешёвого к дорогому:

1. **Промпт.** Роль, правила, примеры, формат. Минуты работы, эффект сразу. С него начинают всегда.
2. **RAG.** Если модели не хватает **фактов** (регламенты, статьи, договоры), их находят поиском и кладут в запрос. Факты легко обновить, а ответ можно проверить по источнику.
3. **Инструмент.** Если нужно **текущее состояние** (статус в Jira) или **точный расчёт**, его получают вызовом системы или кода.
4. **Дообучение (fine-tuning).** Модель дополнительно обучают на сотнях или тысячах примеров. Оно хорошо закрепляет **форму, стиль и поведение** на однотипных задачах. Факты оно добавляет плохо, а после каждого изменения данных его приходится повторять.

Правило: сначала промпт, для фактов RAG, для действий и расчётов инструменты, дообучение — когда первые три уже исчерпаны.`,
    `## Four ways to make a system better

A common question: "can we just fine-tune the model on our data?" Usually not. The options go from cheap to expensive:

1. **Prompt.** Role, rules, examples, format. Minutes of work, immediate effect. You always start here.
2. **RAG.** If the model lacks **facts** (policies, articles, contracts), they are found by search and put into the request. Facts are easy to update, and the answer can be checked against its source.
3. **Tool.** If you need the **current state** (a Jira status) or an **exact calculation**, you get it by calling a system or code.
4. **Fine-tuning.** The model is trained further on hundreds or thousands of examples. It is good at locking in **form, style and behavior** on repetitive tasks. It adds facts poorly and has to be redone every time the data changes.

The rule: prompt first, RAG for facts, tools for actions and calculations, fine-tuning when the first three are exhausted.`,
  ),
  hints: [
    t('Спросите себя: модели не хватает формы ответа, фактов, свежего состояния или стабильного стиля?', 'Ask yourself: does the model lack the answer shape, facts, the current state or a stable style?'),
    t('Дообучение подходит только одной ситуации из шести.', 'Fine-tuning fits only one situation out of six.'),
  ],
};

export const contextEngLevel: LevelDef = {
  id: 'contextEng',
  num: 0,
  module: 3,
  kind: 'widget',
  widget: 'contextEng',
  title: t('Инженерия контекста', 'Context engineering'),
  goal: t(
    'Для трёх реплик клиента соберите контекст агента: всё нужное, но не больше 400 токенов. Три звезды — если нет ничего лишнего.',
    'For three customer messages, assemble the agent context: everything needed, but no more than 400 tokens. Three stars if nothing is superfluous.',
  ),
  theory: t(
    `## Что положить в окно

Промпт — это одна инструкция. Но агент на каждом шаге получает целый **контекст**: правила, историю, документы, описания инструментов, результаты прошлых шагов. **Инженерия контекста** — умение решить, что из этого положить в окно сейчас.

Две ошибки:
- **Не хватает нужного.** Нет номера задачи — агент переспрашивает или выдумывает.
- **Слишком много лишнего.** Окно переполняется, запрос дорожает, а модель хуже находит главное среди шума (уровень {L:l04}).

Приёмы:
- **сводка вместо всей истории**: из длинного разговора хранят факты (уровень {L:l17});
- **поиск вместо всей базы**: в запрос идёт одна нужная статья (уровень {L:l18});
- **только нужные инструменты**: 25 описаний стоят дорого и сбивают агента с выбора;
- **последние реплики**, если ответ зависит от того, о чём только что говорили.

Для каждой реплики подумайте: что агенту нужно знать, чтобы ответить правильно, и без чего он обойдётся?`,
    `## What goes into the window

A prompt is a single instruction. But at every step an agent receives a whole **context**: rules, history, documents, tool descriptions, results of previous steps. **Context engineering** is deciding which of these to put into the window right now.

Two mistakes:
- **Something needed is missing.** Without the issue key the agent asks again or makes it up.
- **Too much noise.** The window overflows, the request gets expensive, and the model has a harder time finding what matters (level {L:l04}).

Techniques:
- **a summary instead of the whole history**: keep the facts from a long conversation (level {L:l17});
- **search instead of the whole knowledge base**: one relevant article goes into the request (level {L:l18});
- **only the needed tools**: 25 descriptions are expensive and confuse the agent's choice;
- **the last messages**, if the answer depends on what was just discussed.

For each message ask yourself: what does the agent need to know to answer correctly, and what can it do without?`,
  ),
  hints: [
    t('Правила и сам вопрос нужны всегда.', 'The rules and the question itself are always needed.'),
    t('Полные версии (вся история, вся база, все инструменты) не влезут в 400 токенов: берите краткие.', 'Full versions (whole history, whole base, all tools) will not fit into 400 tokens: take the short ones.'),
    t('В третьей реплике «её» — это задача из начала разговора, а «да» отвечает на ваш последний вопрос.', 'In the third message "it" is the issue from the start of the conversation, and "yes" answers your last question.'),
  ],
};

export const skillsLevel: LevelDef = {
  id: 'skills',
  num: 0,
  module: 5,
  kind: 'widget',
  widget: 'skills',
  title: t('Навыки агента (Agent Skills)', 'Agent Skills'),
  goal: t(
    'Посмотрите, сколько экономят навыки, и подберите каждому навыку описание так, чтобы все четыре запроса попали в нужный навык.',
    'See how much skills save, then give each skill a description so that all four requests land in the right skill.',
  ),
  theory: t(
    `## Инструкции по требованию

У службы поддержки много процедур: возврат денег, выдача доступа, массовый сбой и другие. Если положить их все в system-промпт, каждый запрос платит за все процедуры сразу, даже когда нужна одна.

**Навык (skill)** — папка с файлом SKILL.md: короткое название и описание, а под ними полная инструкция, иногда со скриптами и шаблонами. Агент всегда видит только **описания** навыков, а полный текст загружает, когда задача подходит. Это называют **постепенным раскрытием** (progressive disclosure).

Чем навык отличается от соседей:
- **инструмент** (уровень {L:l14}) — это действие: вызвать функцию и получить результат;
- **MCP** (уровень {L:l28}) — способ подключить набор инструментов;
- **навык** — знание «как делать»: порядок шагов, правила, шаблоны.

Как и с инструментами (уровень {L:tooldesign}), всё решает описание. Размытое описание («помогает клиентам») подходит ко всему и перехватывает чужие запросы. Слишком узкое не срабатывает там, где должно.`,
    `## Instructions on demand

A support desk has many procedures: refunds, granting access, major incidents and more. If you put them all into the system prompt, every request pays for all procedures at once, even when it needs only one.

A **skill** is a folder with a SKILL.md file: a short name and description, and below them the full instructions, sometimes with scripts and templates. The agent always sees only the skill **descriptions** and loads the full text when a task fits. This is called **progressive disclosure**.

How a skill differs from its neighbors:
- a **tool** (level {L:l14}) is an action: call a function and get a result;
- **MCP** (level {L:l28}) is a way to connect a set of tools;
- a **skill** is know-how: the order of steps, rules, templates.

As with tools (level {L:tooldesign}), the description decides everything. A vague description ("helps customers") fits everything and steals other requests. One that is too narrow does not fire where it should.`,
  ),
  hints: [
    t('Описание должно говорить, когда навык применять, а не только как он называется.', 'A description should say when to use the skill, not just what it is called.'),
    t('Если запрос подходит под два описания, агент путается. Если ни под одно — работает без процедуры.', 'If a request fits two descriptions, the agent gets confused. If it fits none, it works without the procedure.'),
  ],
};

export const longrunLevel: LevelDef = {
  id: 'longrun',
  num: 0,
  module: 5,
  kind: 'widget',
  widget: 'longrun',
  title: t('Долгая задача: смены агентов', 'A long task: agents in shifts'),
  goal: t(
    'Настройте обвязку агента так, чтобы задача из 6 разделов была сделана полностью и без ошибок не больше чем за 8 смен.',
    'Configure the agent harness so that a 6-section task is completed fully and without errors in at most 8 shifts.',
  ),
  theory: t(
    `## Работа, которая не помещается в один разговор

Некоторые задачи идут часами: перенести базу знаний, написать приложение, разобрать тысячу обращений. Окно модели конечно, поэтому работа делится на **сессии**, и каждая новая сессия начинается **без памяти** о предыдущей. Как смены инженеров, где каждый приходит, ничего не зная о прошлой смене.

Что Anthropic советует по опыту долгих агентов:
- **план в начале.** Отдельный шаг разбивает задачу на список. Без него агент не знает объёма и объявляет «готово», сделав половину;
- **файл прогресса.** В конце смены агент записывает, что сделано и что дальше. Следующая смена читает файл и продолжает, а не начинает с нуля;
- **независимый оценщик.** Исполнитель плохо видит свои ошибки, поэтому готовую часть проверяет отдельный агент (как в уровне {L:l19});
- **осторожно с параллельностью.** Независимые части можно делать одновременно, но если они связаны общими файлами, агенты мешают друг другу.

Всё это вместе называют **обвязкой** (harness): цикл, инструменты, проверки и записи вокруг модели.`,
    `## Work that does not fit into one conversation

Some tasks take hours: migrating a knowledge base, building an app, sorting a thousand tickets. The model window is finite, so the work is split into **sessions**, and each new session starts **with no memory** of the previous one. Like engineers working in shifts, where each arrives knowing nothing about the last shift.

What Anthropic advises from experience with long-running agents:
- **a plan at the start.** A separate step splits the task into a list. Without it the agent does not know the scope and declares "done" halfway;
- **a progress file.** At the end of a shift the agent writes down what is done and what is next. The next shift reads the file and continues instead of starting from scratch;
- **an independent evaluator.** A worker barely sees its own mistakes, so a separate agent checks each finished part (as in level {L:l19});
- **careful with parallelism.** Independent parts can be done at once, but if they share files, agents get in each other's way.

All this together is called the **harness**: the loop, tools, checks and notes around the model.`,
  ),
  hints: [
    t('Запустите без настроек и посмотрите, что происходит в каждой смене.', 'Run it with no settings and watch what happens in each shift.'),
    t('Нужны три из четырёх настроек. Одна из них ловушка.', 'You need three of the four settings. One of them is a trap.'),
  ],
};
