import { answerTime, detect, equals, jsonFields, t } from './helpers';
import type { LevelDef, PromptCfg } from './types';
import type { Lang } from '../core/types';

const P = (system: string, prompt: string, temperature = 0): PromptCfg => ({ system, prompt, temperature, model: 'large' });
const byLang = (ru: PromptCfg, en: PromptCfg) => (lang: Lang) => (lang === 'ru' ? ru : en);

export const module1: LevelDef[] = [
  {
    id: 'l06',
    num: 6,
    module: 1,
    kind: 'prompt',
    title: t('Роли: system и user', 'Roles: system and user'),
    goal: t('Ответы клиентам должны быть вежливыми: с приветствием и подписью службы поддержки.', 'Replies must be polite: with a greeting and a support team signature.'),
    theory: t(
      `## Кто говорит с моделью

Запрос к чат-модели — это список сообщений с **ролями**:
- **system** — постоянные правила: кто ты, как отвечать, чего не делать. Его пишет разработчик.
- **user** — реплика пользователя (в нашем случае — шаблон с данными обращения).
- **assistant** — ответы модели (история диалога).

System-промпт задаёт **поведение по умолчанию** для всех запросов. Хорошая роль конкретна:

\`\`\`
Ты — вежливый сотрудник службы поддержки компании.
\`\`\`

В поле «Промпт» \`{{input}}\` заменяется текстом обращения.`,
      `## Who talks to the model

A chat model request is a list of messages with **roles**:
- **system** — persistent rules: who you are, how to answer, what not to do. Written by the developer.
- **user** — the user's message (here — a template with the ticket text).
- **assistant** — the model's replies (dialog history).

The system prompt sets **default behavior** for all requests. A good role is specific:

\`\`\`
You are a polite support team employee.
\`\`\`

In the Prompt field \`{{input}}\` is replaced with the ticket text.`,
    ),
    hints: [t('Заполните System-промпт: опишите роль модели.', 'Fill in the system prompt: describe the model role.')],
    prompt: { initial: byLang(P('', 'Ответь клиенту на обращение:\n{{input}}'), P('', 'Reply to the customer request:\n{{input}}')) },
    tests: [
      { id: 'a', input: t('Не могу войти в Confluence, пишет «нет прав».', 'I cannot log in to Confluence, it says "no permission".'), checks: [detect('greeting'), detect('signature')] },
      { id: 'b', input: t('SUP-107: не приходят письма от клиентов.', 'SUP-107: emails from customers are not delivered.'), checks: [detect('greeting'), detect('signature')] },
      { id: 'c', input: t('Подскажите, как оформить отпуск?', 'How do I request a vacation?'), checks: [detect('greeting'), detect('signature')] },
    ],
    stars: { two: { metric: 'tokens', max: 220 }, three: { metric: 'tokens', max: 190 } },
    reference: { prompt: byLang(P('Ты — вежливый сотрудник службы поддержки.', 'Ответь клиенту на обращение:\n{{input}}'), P('You are a polite support employee.', 'Reply to the customer request:\n{{input}}')) },
    naive: { prompt: byLang(P('', 'Ответь клиенту на обращение:\n{{input}}'), P('', 'Reply to the customer request:\n{{input}}')) },
  },
  {
    id: 'l07',
    num: 7,
    module: 1,
    kind: 'prompt',
    title: t('Few-shot: обучение на примерах', 'Few-shot: learning from examples'),
    goal: t('Модель должна ставить приоритет P1/P2/P3 по правилам компании. Ответ — только метка.', 'The model must assign priority P1/P2/P3 by company rules. Answer — the label only.'),
    theory: t(
      `## Покажите, а не только расскажите

У компании свои правила приоритетов:
- **P1** — сбой у многих пользователей сразу;
- **P2** — проблема у одного пользователя;
- **P3** — вопросы и косметика (опечатки, цвета).

Модель о них не знает и рассуждает «по-бытовому»: увидела слово «ошибка» — поставила P1.

**Few-shot** — несколько примеров «вход → правильный ответ» прямо в промпте. Примеры одновременно показывают и **формат**, и **неочевидные правила**:

\`\`\`
Опечатка на кнопке -> P3
Не работает почта у всего офиса -> P1
\`\`\`

Обычно хватает 2–5 разнообразных примеров. Больше примеров — больше токенов в каждом запросе.`,
      `## Show, don't just tell

The company has its own priority rules:
- **P1** — an outage affecting many users;
- **P2** — a problem for a single user;
- **P3** — questions and cosmetics (typos, colors).

The model doesn't know them and reasons naively: sees "error" — sets P1.

**Few-shot** means a few "input → correct answer" examples right in the prompt. Examples show both the **format** and the **non-obvious rules**:

\`\`\`
Typo on a button -> P3
Mail is down for the whole office -> P1
\`\`\`

2–5 varied examples are usually enough. More examples mean more tokens in every request.`,
    ),
    hints: [
      t('Перечисление меток (P1, P2, P3) даёт формат, но не правила.', 'Listing the labels (P1, P2, P3) gives the format, not the rules.'),
      t('Добавьте 2–3 строки примеров вида «текст -> P2».', 'Add 2–3 example lines like "text -> P2".'),
    ],
    prompt: {
      initial: byLang(P('', 'Определи приоритет обращения (P1, P2 или P3):\n{{input}}'), P('', 'Determine the request priority (P1, P2 or P3):\n{{input}}')),
    },
    tests: [
      { id: 'a', input: t('Опечатка в слове «Отправить» на странице входа, ошибка в тексте', 'Typo in the word "Submit" on the login page, error in the text'), checks: [equals('P3')] },
      { id: 'b', input: t('VPN не работает у всех сотрудников офиса', 'VPN is down for all office employees'), checks: [equals('P1')] },
      { id: 'c', input: t('Не работает кнопка экспорта в моём отчёте', 'The export button is not working in my report'), checks: [equals('P2')] },
      { id: 'd', input: t('Как поменять язык интерфейса?', 'How do I change the interface language?'), checks: [equals('P3')] },
      { id: 'e', input: t('Почта недоступна у всего отдела продаж', 'Mail is unavailable for the whole sales team'), checks: [equals('P1')] },
    ],
    stars: { two: { metric: 'tokens', max: 400 }, three: { metric: 'tokens', max: 330 } },
    reference: {
      prompt: byLang(
        P('', 'Определи приоритет обращения. Примеры:\nОпечатка на кнопке -> P3\nНе работает почта у всего офиса -> P1\nНе открывается мой отчёт -> P2\nОбращение: {{input}}'),
        P('', 'Determine the request priority. Examples:\nTypo on a button -> P3\nMail is down for the whole office -> P1\nMy report does not open -> P2\nTicket: {{input}}'),
      ),
    },
    naive: {
      prompt: byLang(P('', 'Определи приоритет обращения (P1, P2 или P3):\n{{input}}'), P('', 'Determine the request priority (P1, P2 or P3):\n{{input}}')),
    },
  },
  {
    id: 'l08',
    num: 8,
    module: 1,
    kind: 'prompt',
    title: t('Структурированный вывод (JSON)', 'Structured output (JSON)'),
    goal: t('Верните JSON с полями key, priority, component — его будет читать программа.', 'Return JSON with fields key, priority, component — a program will read it.'),
    theory: t(
      `## Ответ для программы, а не для человека

Когда ответ модели обрабатывает код (создать задачу в Jira, записать в БД), нужен **строгий формат**. Самый частый — **JSON**.

Чтобы получить JSON:
1. Явно скажите: «верни JSON».
2. **Точно назовите поля** — программа ищет \`priority\`, а не «приоритет».
3. По возможности — пример или схема.
4. Низкая температура.

Даже так модель иногда ломает формат, поэтому в реальных системах ответ **проверяют кодом** (валидация, повтор) — это уровень {L:l11}.`,
      `## An answer for a program, not a human

When code processes the model's answer (create a Jira issue, write to a DB), you need a **strict format**. The most common is **JSON**.

To get JSON:
1. Say it explicitly: "return JSON".
2. **Name the fields exactly** — the program looks for \`priority\`, not "prio".
3. If possible — an example or a schema.
4. Low temperature.

Even then the model sometimes breaks the format, so real systems **validate it in code** (validation, retry) — that's level {L:l11}.`,
    ),
    hints: [t('Напишите в промпте слово JSON и перечислите поля key, priority, component.', 'Write the word JSON in the prompt and list fields key, priority, component.')],
    prompt: { initial: byLang(P('', 'Извлеки данные из обращения:\n{{input}}'), P('', 'Extract the data from the request:\n{{input}}')) },
    tests: [
      { id: 'a', input: t('SUP-101: VPN не работает у всех сотрудников офиса', 'SUP-101: VPN is down for all office employees'), checks: [jsonFields({ key: 'SUP-101', priority: 'P1', component: 'VPN' })] },
      { id: 'b', input: t('SUP-102: не могу открыть страницу в Confluence', 'SUP-102: I cannot open a page in Confluence'), checks: [jsonFields({ key: 'SUP-102', priority: 'P2', component: 'Confluence' })] },
      { id: 'c', input: t('SUP-106: опечатка на портале в меню', 'SUP-106: typo in the portal menu'), checks: [jsonFields({ key: 'SUP-106', priority: 'P3', component: 'Portal' })] },
    ],
    stars: { two: { metric: 'tokens', max: 260 }, three: { metric: 'tokens', max: 215 } },
    reference: {
      prompt: byLang(P('', 'Извлеки из обращения поля и верни JSON с полями key, priority, component:\n{{input}}'), P('', 'Extract fields from the request and return JSON with fields key, priority, component:\n{{input}}')),
    },
    naive: { prompt: byLang(P('', 'Извлеки данные из обращения в JSON:\n{{input}}'), P('', 'Extract the data from the request as JSON:\n{{input}}')) },
  },
  {
    id: 'l09',
    num: 9,
    module: 1,
    kind: 'prompt',
    title: t('Рассуждение по шагам', 'Step-by-step reasoning'),
    goal: t('Посчитайте, во сколько истекает SLA. Последняя строка ответа — «Ответ: ЧЧ:ММ».', 'Compute when the SLA expires. The last line must be "Answer: HH:MM".'),
    theory: t(
      `## Дайте модели «подумать вслух»

Модель генерирует ответ токен за токеном. Если сразу требовать итог, ей приходится «прыгнуть» к ответу за один шаг — в многошаговых расчётах она ошибается.

**Chain-of-thought** (рассуждение по шагам): попросите сначала расписать промежуточные шаги, а потом дать ответ.

\`\`\`
Рассуждай шаг за шагом, затем дай итог в формате «Ответ: ЧЧ:ММ».
\`\`\`

Цена — больше токенов на выходе. В современных «рассуждающих» моделях этот приём встроен, но в промптах для обычных моделей он по-прежнему полезен.`,
      `## Let the model "think aloud"

The model generates the answer token by token. If you demand the result immediately, it has to "jump" to the answer in one step — and it errs in multi-step calculations.

**Chain-of-thought**: ask it to write out intermediate steps first, then give the answer.

\`\`\`
Think step by step, then give the result as "Answer: HH:MM".
\`\`\`

The cost is more output tokens. Modern "reasoning" models have this built in, but for regular models the trick is still useful.`,
    ),
    hints: [t('Добавьте в промпт «рассуждай шаг за шагом».', 'Add "think step by step" to the prompt.')],
    prompt: {
      initial: byLang(P('', 'Посчитай дедлайн по SLA. Итог дай в формате «Ответ: ЧЧ:ММ».\n{{input}}'), P('', 'Calculate the SLA deadline. Give the result as "Answer: HH:MM".\n{{input}}')),
    },
    tests: [
      { id: 'a', input: t('Обращение создано в 10:40. SLA на решение — 3 часа 35 минут.', 'The ticket was created at 10:40. Resolution SLA is 3 hours 35 minutes.'), checks: [answerTime('14:15')] },
      { id: 'b', input: t('Обращение создано в 09:50. SLA на решение — 4 часа 20 минут.', 'The ticket was created at 09:50. Resolution SLA is 4 hours 20 minutes.'), checks: [answerTime('14:10')] },
      { id: 'c', input: t('Обращение создано в 15:25. SLA на решение — 2 часа 45 минут.', 'The ticket was created at 15:25. Resolution SLA is 2 hours 45 minutes.'), checks: [answerTime('18:10')] },
    ],
    stars: { two: { metric: 'tokens', max: 420 }, three: { metric: 'tokens', max: 360 } },
    reference: {
      prompt: byLang(
        P('', 'Посчитай дедлайн по SLA. Рассуждай шаг за шагом, итог дай в формате «Ответ: ЧЧ:ММ».\n{{input}}'),
        P('', 'Calculate the SLA deadline. Think step by step, give the result as "Answer: HH:MM".\n{{input}}'),
      ),
    },
    naive: {
      prompt: byLang(P('', 'Посчитай дедлайн по SLA. Итог дай в формате «Ответ: ЧЧ:ММ».\n{{input}}'), P('', 'Calculate the SLA deadline. Give the result as "Answer: HH:MM".\n{{input}}')),
    },
  },
];
