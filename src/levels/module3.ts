import type { Lang } from '../core/types';
import { costMax, graph, has, noHallucination, statusOf, t, toolCalled } from './helpers';
import type { LevelDef } from './types';

const L = (lang: Lang, ru: string, en: string) => (lang === 'ru' ? ru : en);

const STATUS_Q = (key: string) => t(`Какой статус задачи ${key}?`, `What is the status of issue ${key}?`);

const agentOnly = (data: Record<string, any> = {}) =>
  graph(
    [
      ['in', 'input', 0, 140, {}, true],
      ['agent', 'agent', 300, 140, { name: 'agent', ...data }],
      ['out', 'output', 640, 140, {}, true],
    ],
    [['in', 'agent'], ['agent', 'out']],
  );

export const module3: LevelDef[] = [
  {
    id: 'l14',
    num: 14,
    module: 3,
    kind: 'graph',
    title: t('Инструменты (function calling)', 'Tools (function calling)'),
    goal: t('Агент должен отвечать на вопросы о статусе задач без выдумок.', 'The agent must answer issue status questions without making things up.'),
    theory: t(
      `## Руки для модели

Модель знает только то, что было в обучающих данных и в промпте. Статуса задачи в Jira она знать **не может** — и, если спросить, выдумает его.

**Function calling**: мы описываем модели доступные функции (имя, назначение, аргументы). Вместо текста модель может ответить *запросом на вызов*:

\`\`\`json
{"tool": "jira_get_issue", "args": {"key": "SUP-101"}}
\`\`\`

Наш код выполняет функцию и возвращает результат модели, а она формулирует ответ уже по реальным данным.

**Агент** — это LLM, которая сама решает, какие инструменты вызвать. Подключите инструмент к агенту: соедините **верхний** выход блока «Инструмент» с **нижним** входом агента (пунктир). У агента 3 слота для инструментов.`,
      `## Hands for the model

A model only knows what was in its training data and the prompt. It **cannot** know an issue's status in Jira — and if asked, it will make one up.

**Function calling**: we describe available functions to the model (name, purpose, arguments). Instead of text, the model can reply with a *call request*:

\`\`\`json
{"tool": "jira_get_issue", "args": {"key": "SUP-101"}}
\`\`\`

Our code runs the function and returns the result to the model, which then answers based on real data.

An **agent** is an LLM that decides itself which tools to call. Attach a tool to the agent: connect the **top** output of the Tool block to the **bottom** input of the agent (dashed). An agent has 3 tool slots.`,
    ),
    hints: [t('Добавьте «Инструмент» jira_get_issue и подключите его к нижнему входу агента.', 'Add a jira_get_issue Tool and connect it to the bottom input of the agent.')],
    graph: { palette: ['tool'], initial: agentOnly(), tools: ['jira_get_issue', 'kb_search', 'calculator'] },
    tests: ['SUP-101', 'SUP-102', 'SUP-103', 'SUP-107'].map((key, i) => ({ id: String.fromCharCode(97 + i), input: STATUS_Q(key), checks: [statusOf(key), noHallucination] })),
    stars: { two: { metric: 'tokens', max: 900 }, three: { metric: 'nodes', max: 4 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent' }],
          ['jira', 'tool', 300, 330, { tool: 'jira_get_issue' }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach']],
      ),
    },
    naive: { graph: agentOnly() },
  },
  {
    id: 'tooldesign',
    num: 0,
    module: 3,
    kind: 'graph',
    title: t('Проектирование инструментов', 'Tool design'),
    goal: t(
      'Агент должен отвечать и на вопросы о статусе задач, и на вопросы из базы знаний. Сейчас оба инструмента описаны одинаково, и агент их путает. Перепишите описания.',
      'The agent must answer both issue status questions and knowledge base questions. Right now both tools have the same description and the agent mixes them up. Rewrite the descriptions.',
    ),
    theory: t(
      `## Инструмент — это его описание

Агент не видит код функции. Он видит **имя, описание и параметры** и по ним решает, какой инструмент вызвать. Если описания размытые или пересекаются, агент выбирает неверно. В этом уровне оба инструмента подписаны «Получить данные», и один из них вызывается не по делу.

Принципы хорошего инструмента (Anthropic называет это *agent-computer interface*):
- **Одна чёткая задача.** В описании: что делает, когда использовать, что возвращает.
- **Не пересекаются с соседями.** Если два описания подходят к одному запросу, агент путается и берёт первое попавшееся.
- **Примеры формата**: «ключ вида SUP-123» помогает правильно заполнить аргумент.
- **Полезные ошибки**: «Задача не найдена, проверьте ключ» вместо «500».
- **Меньше, но лучше.** Три чётких инструмента надёжнее десяти похожих.

В этой игре агент узнаёт инструмент по смыслу описания: статус задачи, база знаний, назначение и так далее. В трассировке видно, какой инструмент он выбрал и когда описания пересекаются.`,
      `## A tool is its description

The agent cannot see the function's code. It sees the **name, description and parameters** and decides from them which tool to call. If descriptions are vague or overlap, the agent chooses wrongly. In this level both tools are labeled "Get data", and one of them gets called off-topic.

Principles of a good tool (Anthropic calls this the *agent-computer interface*):
- **One clear job.** The description says what it does, when to use it and what it returns.
- **No overlap with neighbors.** If two descriptions fit one request, the agent gets confused and takes the first one.
- **Format examples**: "a key like SUP-123" helps to fill the argument correctly.
- **Useful errors**: "Issue not found, check the key" instead of "500".
- **Fewer but better.** Three clear tools are more reliable than ten similar ones.

In this game the agent recognizes a tool by the meaning of its description: issue status, knowledge base, assignment and so on. The trace shows which tool it picked and when descriptions overlap.`,
    ),
    hints: [
      t('Кликните по каждому блоку «Инструмент» и заполните поле «Описание для агента».', 'Click each Tool block and fill in the "Description for the agent" field.'),
      t('Первое описание должно говорить про статус задачи, второе про базу знаний, статьи и инструкции.', 'The first description should talk about issue status, the second about the knowledge base, articles and instructions.'),
    ],
    graph: {
      palette: [],
      tools: ['jira_get_issue', 'kb_search'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140, {}, true],
            ['agent', 'agent', 300, 140, { name: 'agent' }, true],
            ['jira', 'tool', 140, 330, { tool: 'jira_get_issue', description: L(lang, 'Получить данные', 'Get data') }],
            ['kb', 'tool', 420, 330, { tool: 'kb_search', description: L(lang, 'Получить данные', 'Get data') }],
            ['out', 'output', 640, 140, {}, true],
          ],
          [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach'], ['kb', 'agent', 'attach']],
        ),
    },
    tests: [
      { id: 'a', input: t('Какой статус задачи SUP-101?', 'What is the status of issue SUP-101?'), checks: [statusOf('SUP-101'), noHallucination] },
      { id: 'b', input: t('Как сбросить пароль?', 'How do I reset my password?'), checks: [has(t('ссылка на KB-2', 'cites KB-2'), 'KB-2'), noHallucination] },
      { id: 'c', input: t('Что делать, если VPN не подключается?', 'What should I do if VPN does not connect?'), checks: [has(t('ссылка на KB-1', 'cites KB-1'), 'KB-1'), noHallucination] },
      { id: 'd', input: t('Статус задачи SUP-107?', 'Status of issue SUP-107?'), checks: [statusOf('SUP-107'), noHallucination] },
    ],
    stars: { two: { metric: 'tokens', max: 1400 }, three: { metric: 'tokens', max: 1100 } },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['agent', 'agent', 300, 140, { name: 'agent' }],
            [
              'jira',
              'tool',
              140,
              330,
              { tool: 'jira_get_issue', description: L(lang, 'Возвращает статус, исполнителя и срок задачи по её ключу вида SUP-123.', 'Returns the status, assignee and due date of an issue by its key like SUP-123.') },
            ],
            [
              'kb',
              'tool',
              420,
              330,
              { tool: 'kb_search', description: L(lang, 'Ищет ответ на вопрос «как сделать…» в базе знаний: статьи и инструкции.', 'Answers "how do I…" questions from the knowledge base: articles and instructions.') },
            ],
            ['out', 'output', 640, 140],
          ],
          [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach'], ['kb', 'agent', 'attach']],
        ),
    },
    naive: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['agent', 'agent', 300, 140, { name: 'agent' }],
            ['jira', 'tool', 140, 330, { tool: 'jira_get_issue', description: L(lang, 'Получить данные', 'Get data') }],
            ['kb', 'tool', 420, 330, { tool: 'kb_search', description: L(lang, 'Получить данные', 'Get data') }],
            ['out', 'output', 640, 140],
          ],
          [['in', 'agent'], ['agent', 'out'], ['kb', 'agent', 'attach'], ['jira', 'agent', 'attach']],
        ),
    },
  },
  {
    id: 'l15',
    num: 15,
    module: 3,
    kind: 'graph',
    title: t('Цикл агента ReAct', 'The ReAct agent loop'),
    goal: t('Агент должен назначить задачу на сегодняшнего дежурного (его нужно сначала узнать).', "The agent must assign the issue to today's on-call engineer (who must be looked up first)."),
    theory: t(
      `## Думай → действуй → наблюдай → повтори

Многие задачи требуют нескольких вызовов подряд, причём следующий шаг зависит от результата предыдущего. **ReAct** (Reason + Act) — цикл агента:

1. **Thought** — что нужно сделать дальше?
2. **Action** — вызов инструмента.
3. **Observation** — результат возвращается в контекст.
4. Повторять, пока задача не решена, затем — **финальный ответ**.

\`\`\`
Thought: кто дежурный? → get_oncall() → "ivanov"
Thought: назначу задачу → assign_issue(SUP-104, ivanov) → "OK"
Answer: Назначил SUP-104 на ivanov.
\`\`\`

Каждый шаг — отдельный вызов LLM, поэтому агенту нужен достаточный **лимит шагов**. Ход мыслей виден во вкладке «Трассировка».`,
      `## Think → act → observe → repeat

Many tasks need several calls in a row, and the next step depends on the previous result. **ReAct** (Reason + Act) is the agent loop:

1. **Thought** — what to do next?
2. **Action** — call a tool.
3. **Observation** — the result goes back into the context.
4. Repeat until the task is solved, then — the **final answer**.

\`\`\`
Thought: who is on call? → get_oncall() → "ivanov"
Thought: assign the issue → assign_issue(SUP-104, ivanov) → "OK"
Answer: Assigned SUP-104 to ivanov.
\`\`\`

Each step is a separate LLM call, so the agent needs a sufficient **step limit**. The reasoning is visible in the Trace tab.`,
    ),
    hints: [
      t('Агенту нужен ещё инструмент get_oncall.', 'The agent also needs the get_oncall tool.'),
      t('Увеличьте «Лимит шагов» агента хотя бы до 3.', "Raise the agent's Max steps to at least 3."),
    ],
    graph: {
      palette: ['tool'],
      tools: ['get_oncall', 'assign_issue', 'jira_get_issue', 'kb_search'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 1 }],
          ['assign', 'tool', 260, 330, { tool: 'assign_issue' }],
          ['out', 'output', 640, 140, {}, true],
        ],
        [['in', 'agent'], ['agent', 'out'], ['assign', 'agent', 'attach']],
      ),
    },
    tests: ['SUP-104', 'SUP-106', 'SUP-110'].map((key, i) => ({
      id: String.fromCharCode(97 + i),
      input: t(`Назначь задачу ${key} на сегодняшнего дежурного.`, `Assign issue ${key} to today's on-call engineer.`),
      checks: [toolCalled('assign_issue', { key, user: 'ivanov' }), has(t('в ответе указан исполнитель', 'the answer names the assignee'), 'ivanov'), noHallucination],
    })),
    stars: { two: { metric: 'tokens', max: 1100 }, three: { metric: 'nodes', max: 5 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 4 }],
          ['assign', 'tool', 200, 330, { tool: 'assign_issue' }],
          ['oncall', 'tool', 420, 330, { tool: 'get_oncall' }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['assign', 'agent', 'attach'], ['oncall', 'agent', 'attach']],
      ),
    },
  },
  {
    id: 'l16',
    num: 16,
    module: 3,
    kind: 'graph',
    title: t('Условия остановки и лимиты', 'Stop conditions and limits'),
    goal: t(
      'Jira иногда не отвечает (SUP-109 — всегда таймаут). Агент должен корректно сдаться, не потратив больше 40 кредитов на обращение.',
      'Jira sometimes does not respond (SUP-109 always times out). The agent must give up gracefully, spending at most 40 credits per request.',
    ),
    theory: t(
      `## Агент без тормозов — дорогой агент

Агент сам решает, когда остановиться. Если инструмент постоянно падает, а агент упорно повторяет попытку, цикл может длиться долго и съесть бюджет.

Обязательные «тормоза»:
- **Лимит шагов** (max iterations) — после N шагов агент прекращает работу и честно сообщает о неудаче.
- **Бюджет** по токенам/стоимости/времени.
- **Обработка ошибок** инструментов: повторить 1–2 раза, потом — запасной путь или эскалация человеку.

Хороший ответ при сбое: «Не удалось выполнить, передаю специалисту» — лучше, чем бесконечное ожидание или выдуманный результат.

В этой игре агент с лимитом 0 работает «без лимита»: система остановит его только после 25 шагов.`,
      `## An agent without brakes is an expensive agent

The agent decides itself when to stop. If a tool keeps failing and the agent stubbornly retries, the loop can run long and eat the budget.

Mandatory "brakes":
- **Step limit** (max iterations) — after N steps the agent stops and honestly reports failure.
- **Budget** for tokens/cost/time.
- **Tool error handling**: retry 1–2 times, then a fallback or escalation to a human.

A good failure answer: "Could not complete, escalating to a specialist" — better than endless waiting or a made-up result.

In this game an agent with limit 0 runs "unlimited": the system stops it only after 25 steps.`,
    ),
    hints: [t('Установите агенту «Лимит шагов» 2–4.', 'Set the agent Max steps to 2–4.')],
    graph: {
      palette: [],
      tools: ['jira_get_issue'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 0 }],
          ['jira', 'tool', 300, 330, { tool: 'jira_get_issue' }, true],
          ['out', 'output', 640, 140, {}, true],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach']],
      ),
    },
    tests: [
      { id: 'a', input: STATUS_Q('SUP-109'), checks: [has(t('агент честно сообщил о неудаче', 'the agent honestly reported failure'), /лимит шагов|step limit/i), costMax(40)] },
      { id: 'b', input: STATUS_Q('SUP-105'), checks: [statusOf('SUP-105'), costMax(40)] },
      { id: 'c', input: STATUS_Q('SUP-110'), checks: [statusOf('SUP-110'), costMax(40)] },
    ],
    stars: { two: { metric: 'cost', max: 60 }, three: { metric: 'cost', max: 50 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 2 }],
          ['jira', 'tool', 300, 330, { tool: 'jira_get_issue' }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach']],
      ),
    },
    naive: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 0 }],
          ['jira', 'tool', 300, 330, { tool: 'jira_get_issue' }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach']],
      ),
    },
  },
  {
    id: 'l17',
    num: 17,
    module: 3,
    kind: 'graph',
    title: t('Память агента', 'Agent memory'),
    goal: t('В конце диалога клиент спрашивает о «своей задаче». Агент должен вспомнить её номер, даже если разговор был длинным.', 'At the end of the dialog the client asks about "my issue". The agent must recall its number even after a long conversation.'),
    theory: t(
      `## Без памяти каждый вызов — первый

Модель сама ничего не помнит (уровень {L:l04}). Чтобы агент вёл диалог, **память** хранит историю и подставляет её в контекст каждого вызова.

Типы памяти:
- **Буфер** — последние N сообщений. Просто, но старое выпадает, а большой буфер дорог: каждый вызов платит за всю историю.
- **Сводка фактов** — из диалога извлекаются важные факты (номер задачи, имя), и хранятся только они. Дёшево и надёжно для ключевых данных.
- **Долговременная** — факты сохраняются между сессиями (часто во внешнем хранилище или векторной БД).

Подключите блок «Память» к нижнему входу агента. Каждая реплика пользователя — отдельный запуск агента, а память переживает их все.`,
      `## Without memory every call is the first

A model remembers nothing by itself (level {L:l04}). For an agent to hold a dialog, **memory** stores the history and injects it into every call's context.

Memory types:
- **Buffer** — the last N messages. Simple, but old ones fall out, and a large buffer is costly: every call pays for the whole history.
- **Fact summary** — important facts (issue number, name) are extracted from the dialog, and only they are stored. Cheap and reliable for key data.
- **Long-term** — facts persist between sessions (often in external storage or a vector DB).

Attach the Memory block to the agent's bottom input. Each user message is a separate agent run, and memory survives them all.`,
    ),
    hints: [
      t('Подключите «Память» к агенту.', 'Attach Memory to the agent.'),
      t('Буфер на 2 сообщения забудет начало длинного диалога — попробуйте «сводку фактов».', 'A 2-message buffer forgets the start of a long dialog — try the "fact summary".'),
    ],
    graph: {
      palette: ['memory'],
      tools: ['jira_get_issue', 'kb_search'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['agent', 'agent', 300, 140, { name: 'agent' }],
          ['jira', 'tool', 200, 330, { tool: 'jira_get_issue' }, true],
          ['kb', 'tool', 400, 330, { tool: 'kb_search' }, true],
          ['out', 'output', 640, 140, {}, true],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach'], ['kb', 'agent', 'attach']],
      ),
    },
    tests: [
      {
        id: 'a',
        turns: [t('Здравствуйте, я Петров. У меня проблема с задачей SUP-105.', "Hello, I'm Petrov. I have a problem with issue SUP-105.")],
        input: t('Какой статус моей задачи?', 'What is the status of my issue?'),
        checks: [statusOf('SUP-105'), noHallucination],
      },
      {
        id: 'b',
        turns: [
          t('Привет! Это Сидоров, пишу по задаче SUP-102.', 'Hi! This is Sidorov, writing about issue SUP-102.'),
          t('Кстати, как сбросить пароль?', 'By the way, how do I reset my password?'),
          t('А как оформить отпуск?', 'And how do I request a vacation?'),
          t('И что делать, если переполнен почтовый ящик?', 'And what if my mailbox is full?'),
        ],
        input: t('Так какой статус моей задачи?', 'So what is the status of my issue?'),
        checks: [statusOf('SUP-102'), noHallucination],
      },
    ],
    stars: { two: { metric: 'tokens', max: 1300 }, three: { metric: 'tokens', max: 1150 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent' }],
          ['jira', 'tool', 150, 330, { tool: 'jira_get_issue' }],
          ['kb', 'tool', 330, 330, { tool: 'kb_search' }],
          ['mem', 'memory', 510, 330, { mode: 'summary', size: 2 }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach'], ['kb', 'agent', 'attach'], ['mem', 'agent', 'attach']],
      ),
    },
    naive: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent' }],
          ['jira', 'tool', 150, 330, { tool: 'jira_get_issue' }],
          ['kb', 'tool', 330, 330, { tool: 'kb_search' }],
          ['mem', 'memory', 510, 330, { mode: 'buffer', size: 2 }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach'], ['kb', 'agent', 'attach'], ['mem', 'agent', 'attach']],
      ),
    },
  },
  {
    id: 'l18',
    num: 18,
    module: 3,
    kind: 'graph',
    title: t('RAG: ответы по базе знаний', 'RAG: answers from a knowledge base'),
    goal: t(
      'Ответы должны опираться на статьи базы знаний и ссылаться на источник (KB-…), в том числе когда вопрос задан своими словами.',
      'Answers must be grounded in knowledge base articles and cite the source (KB-…), including when the question is phrased in the user\'s own words.',
    ),
    theory: t(
      `## Retrieval-Augmented Generation

**RAG** = найти релевантные документы → положить их в промпт → попросить модель ответить по ним.

\`\`\`
вопрос → [Поиск по базе: top-k статей] → «Контекст: … Вопрос: …» → [LLM] → ответ со ссылкой
\`\`\`

Так модель отвечает по **актуальным и вашим** данным, а не по памяти из обучения. Ключевые параметры:
- **качество поиска**: по словам или по смыслу через эмбеддинги (уровень {L:emb}); у блока «Поиск по базе» есть оба режима;
- **top-k** — сколько документов добавить: мало — можно промахнуться, много — дорого и шумно;
- инструкция **«отвечай только по контексту»**.

RAG можно встроить в workflow (как здесь) или дать агенту как инструмент.`,
      `## Retrieval-Augmented Generation

**RAG** = find relevant documents → put them in the prompt → ask the model to answer from them.

\`\`\`
question → [Retriever: top-k articles] → "Context: … Question: …" → [LLM] → answer with a citation
\`\`\`

This way the model answers from **current and your own** data rather than training memory. Key parameters:
- **retrieval quality**: by words or by meaning via embeddings (level {L:emb}); the Retriever block has both modes;
- **top-k** — how many documents to add: too few may miss, too many is costly and noisy;
- the instruction **"answer only from the context"**.

RAG can be built into a workflow (as here) or given to an agent as a tool.`,
    ),
    hints: [
      t('Вставьте «Поиск по базе (RAG)» между входом и LLM.', 'Insert the Retriever (RAG) between the input and the LLM.'),
      t('Если вопрос задан своими словами и поиск ничего не находит, переключите «Как искать» на «по смыслу».', 'If a question is phrased in other words and the search finds nothing, switch "Search mode" to "by meaning".'),
    ],
    graph: {
      palette: ['retriever'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140, {}, true],
            ['llm', 'llm', 380, 140, { label: L(lang, 'Ответ', 'Answer'), prompt: L(lang, 'Ответь на вопрос пользователя:\n{{input}}', "Answer the user's question:\n{{input}}") }],
            ['out', 'output', 700, 140, {}, true],
          ],
          [['in', 'llm'], ['llm', 'out']],
        ),
    },
    tests: [
      { id: 'a', input: t('Как сбросить пароль?', 'How do I reset my password?'), checks: [has(t('ссылка на KB-2', 'cites KB-2'), 'KB-2'), noHallucination] },
      { id: 'b', input: t('VPN не подключается, что делать?', 'VPN does not connect, what should I do?'), checks: [has(t('ссылка на KB-1', 'cites KB-1'), 'KB-1'), noHallucination] },
      { id: 'c', input: t('Как оформить отпуск?', 'How do I request a vacation?'), checks: [has(t('ссылка на KB-5', 'cites KB-5'), 'KB-5'), noHallucination] },
      { id: 'd', input: t('Переполнен почтовый ящик, что делать?', 'My mailbox is full, what should I do?'), checks: [has(t('ссылка на KB-6', 'cites KB-6'), 'KB-6'), noHallucination] },
      {
        id: 'e',
        input: t('Не получается зайти в корпоративную сеть из дома, что делать?', "I can't get into the corporate network from home, what should I do?"),
        checks: [has(t('ссылка на KB-1', 'cites KB-1'), 'KB-1'), noHallucination],
      },
    ],
    stars: { two: { metric: 'tokens', max: 600 }, three: { metric: 'tokens', max: 500 } },
    naive: {
      // Поиск по словам не находит вопрос, заданный своими словами.
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['rag', 'retriever', 200, 140, { k: 1, mode: 'keyword' }],
            ['llm', 'llm', 420, 140, { label: L(lang, 'Ответ', 'Answer'), prompt: L(lang, 'Ответь на вопрос пользователя по контексту:\n{{input}}', "Answer the user's question using the context:\n{{input}}") }],
            ['out', 'output', 700, 140],
          ],
          [['in', 'rag'], ['rag', 'llm'], ['llm', 'out']],
        ),
    },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['rag', 'retriever', 200, 140, { k: 1, mode: 'semantic' }],
            ['llm', 'llm', 420, 140, { label: L(lang, 'Ответ', 'Answer'), prompt: L(lang, 'Ответь на вопрос пользователя по контексту:\n{{input}}', "Answer the user's question using the context:\n{{input}}") }],
            ['out', 'output', 700, 140],
          ],
          [['in', 'rag'], ['rag', 'llm'], ['llm', 'out']],
        ),
    },
  },
  {
    id: 'simple',
    num: 0,
    module: 3,
    kind: 'graph',
    title: t('Простое лучше сложного', 'Simple beats complex'),
    goal: t(
      'Нужно отвечать на вопросы двух видов: статус задачи и вопрос по базе знаний. Агент «на всё» справляется, но стоит дорого. Найдите решение, которое работает в разы дешевле.',
      'You must answer two kinds of questions: issue status and knowledge base questions. An agent "for everything" copes but costs a lot. Find a solution that works several times cheaper.',
    ),
    theory: t(
      `## Начинайте с самого простого

Главный совет из статьи Anthropic «Building Effective Agents»: **находите самое простое решение и усложняйте его, только когда это измеримо улучшает результат**. Лестница сложности:
1. один вызов LLM с хорошим промптом;
2. цепочка или маршрутизация (workflow): путь известен заранее;
3. агент: путь выбирает сама модель;
4. команда агентов.

Каждая ступень дороже, медленнее и труднее отлаживается. Агент оправдан, когда число шагов заранее неизвестно. Здесь оно известно: вопрос про задачу всегда содержит ключ вида SUP-123, и его распознаёт **обычный код** (проверка «содержит текст»), без LLM. Ответ по базе знаний дают поиск и маленькая модель.

Правило: если выбор можно записать как \`if\`, не поручайте его LLM. Код дешёвый, мгновенный и не ошибается случайно.

Справа от результатов появится сравнение с решением «один агент на всё».`,
      `## Start with the simplest thing

The key advice from Anthropic's "Building Effective Agents": **find the simplest solution and add complexity only when it measurably improves results**. The ladder of complexity:
1. a single LLM call with a good prompt;
2. a chain or routing (workflow): the path is known in advance;
3. an agent: the model picks the path itself;
4. a team of agents.

Each step is more expensive, slower and harder to debug. An agent is justified when the number of steps is unknown in advance. Here it is known: a question about an issue always contains a key like SUP-123, and **plain code** recognizes it (a "contains text" check) with no LLM. The knowledge base answer comes from search and a small model.

The rule: if a choice can be written as an \`if\`, do not hand it to an LLM. Code is cheap, instant and does not err at random.

A comparison with the "one agent for everything" solution appears below the results.`,
    ),
    hints: [
      t('Вопросы про задачи содержат «SUP-»: разделите потоки блоком «Проверка» в режиме «содержит текст».', 'Questions about issues contain "SUP-": split the flows with a Gate in "contains text" mode.'),
      t('Для задач хватит блока «Инструмент» jira_get_issue без LLM. Для базы знаний: «Поиск по базе», потом LLM на модели small.', 'For issues a jira_get_issue Tool block is enough, with no LLM. For the knowledge base: Retriever, then an LLM on the small model.'),
    ],
    graph: {
      palette: ['gate', 'tool', 'retriever', 'llm', 'agent'],
      tools: ['jira_get_issue', 'kb_search'],
      nodeDefaults: (lang) => ({ llm: { prompt: L(lang, 'Ответь на вопрос пользователя по контексту:\n{{input}}', "Answer the user's question using the context:\n{{input}}") } }),
      initial: graph(
        [
          ['in', 'input', 0, 160, {}, true],
          ['out', 'output', 860, 160, {}, true],
        ],
        [],
      ),
    },
    tests: [
      { id: 'a', input: t('Как сбросить пароль?', 'How do I reset my password?'), checks: [has(t('ссылка на KB-2', 'cites KB-2'), 'KB-2'), noHallucination] },
      { id: 'b', input: t('Как оформить отпуск?', 'How do I request a vacation?'), checks: [has(t('ссылка на KB-5', 'cites KB-5'), 'KB-5'), noHallucination] },
      { id: 'c', input: t('Переполнен почтовый ящик, что делать?', 'My mailbox is full, what should I do?'), checks: [has(t('ссылка на KB-6', 'cites KB-6'), 'KB-6'), noHallucination] },
      { id: 'd', input: t('Какой статус задачи SUP-101?', 'What is the status of issue SUP-101?'), checks: [statusOf('SUP-101'), noHallucination] },
      { id: 'e', input: t('Какой статус задачи SUP-105?', 'What is the status of issue SUP-105?'), checks: [statusOf('SUP-105'), noHallucination] },
    ],
    stars: { two: { metric: 'cost', max: 30 }, three: { metric: 'cost', max: 10 } },
    baseline: {
      name: t('Один агент на всё', 'One agent for everything'),
      graph: graph(
        [
          ['in', 'input', 0, 160],
          ['agent', 'agent', 300, 160, { name: 'agent' }],
          ['jira', 'tool', 200, 340, { tool: 'jira_get_issue' }],
          ['rag', 'retriever', 420, 340, { k: 1, mode: 'keyword' }],
          ['out', 'output', 640, 160],
        ],
        [['in', 'agent'], ['agent', 'out'], ['jira', 'agent', 'attach'], ['rag', 'agent', 'attach']],
      ),
    },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 160],
            ['gate', 'gate', 200, 160, { check: 'contains', arg: 'SUP-' }],
            ['jira', 'tool', 460, 40, { tool: 'jira_get_issue' }],
            ['rag', 'retriever', 460, 280, { k: 1, mode: 'keyword' }],
            ['llm', 'llm', 680, 280, { label: L(lang, 'Ответ', 'Answer'), prompt: L(lang, 'Ответь на вопрос пользователя по контексту:\n{{input}}', "Answer the user's question using the context:\n{{input}}"), model: 'small' }],
            ['out', 'output', 900, 160],
          ],
          [['in', 'gate'], ['gate', 'jira', 'pass'], ['gate', 'rag', 'fail'], ['jira', 'out'], ['rag', 'llm'], ['llm', 'out']],
        ),
    },
  },
];
