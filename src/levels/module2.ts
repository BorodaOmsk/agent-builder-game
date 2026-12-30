import { ETA_TEXT } from '../core/mockllm';
import type { Lang } from '../core/types';
import type { Graph, NodeType } from '../engine/types';
import type { Priority } from '../core/world';
import { detect, equals, graph, jsonFields, stepsFor, t } from './helpers';
import type { Check, LevelDef } from './types';

const L = (lang: Lang, ru: string, en: string) => (lang === 'ru' ? ru : en);

/** Есть ли в графе связь между блоками двух типов (для шагов обучения). */
const linked = (g: Graph, from: NodeType, to: NodeType) =>
  g.edges.some((e) => g.nodes.find((n) => n.id === e.source)?.type === from && g.nodes.find((n) => n.id === e.target)?.type === to);

const etaFor = (p: Priority): Check => ({
  label: t(`срок решения для ${p}`, `resolution time for ${p}`),
  test: (r) => r.output.includes(ETA_TEXT[p][r.lang === 'ru' ? 0 : 1]),
});

const extractPrompt = (lang: Lang) => L(lang, 'Извлеки поля и верни JSON с полями key, priority, category:\n{{input}}', 'Extract fields and return JSON with fields key, priority, category:\n{{input}}');
const replyPrompt = (lang: Lang) => L(lang, 'Напиши ответ клиенту по этим данным:\n{{input}}', 'Write a reply to the customer using this data:\n{{input}}');

export const module2: LevelDef[] = [
  {
    id: 'tut',
    num: 0,
    module: 2,
    kind: 'graph',
    title: t('Первый граф: знакомство с конструктором', 'Your first graph: meet the builder'),
    goal: t(
      'Соберите цепочку Вход → LLM → Выход так, чтобы каждый ответ клиенту был вежливым: с приветствием и подписью.',
      'Build the chain Input → LLM → Output so that every reply to a customer is polite: with a greeting and a signature.',
    ),
    theory: t(
      `## Как работает конструктор

Здесь вы собираете программу из **блоков**, а данные идут по **связям**. Слева — палитра блоков, в центре — поле, справа — настройки выбранного блока.

- **Добавить блок:** кликните по нему в палитре (или перетащите на поле).
- **Соединить:** потяните мышью от точки на правом краю блока к точке на левом краю следующего. Если мышью неудобно, выберите блок и воспользуйтесь разделом **«Соединения»** в настройках: там то же самое через списки, и работает с клавиатуры.
- **Настроить:** кликните по блоку, и справа появятся его параметры (промпт, роль, температура…). Панель «Что заметила модель» показывает, как модель прочитала ваш промпт.
- **Запустить:** кнопка «▶ Запустить тесты» прогоняет все тесты. Дальше можно нажать «▶ Проиграть» и увидеть по шагам, как данные шли по графу: активная связь подсвечивается.
- **Удалить:** выберите блок и нажмите Delete или кнопку в настройках.

Блоки **Вход** и **Выход** уже на поле. Выполните шаги в чек-листе: каждый отмечается сам.`,
      `## How the builder works

You assemble a program from **blocks**, and data flows along **connections**. The palette is on the left, the canvas in the middle, and the settings of the selected block on the right.

- **Add a block:** click it in the palette (or drag it onto the canvas).
- **Connect:** drag from the dot on a block's right edge to the dot on the next block's left edge. If the mouse is inconvenient, select a block and use the **"Connections"** section in its settings: it does the same through lists and works from the keyboard.
- **Configure:** click a block and its parameters (prompt, role, temperature…) appear on the right. The "What the model noticed" panel shows how the model read your prompt.
- **Run:** the "▶ Run tests" button runs all tests. Then press "▶ Play" to watch step by step how data moved through the graph: the active connection is highlighted.
- **Delete:** select a block and press Delete or use the button in its settings.

The **Input** and **Output** blocks are already on the canvas. Follow the checklist: each step ticks itself off.`,
    ),
    hints: [
      t('Роль — это System-промпт блока LLM: например, «Ты — вежливый сотрудник службы поддержки».', 'The role is the LLM block\'s System prompt, e.g. "You are a polite support team employee".'),
      t('Если точку соединения не удаётся поймать мышью, откройте «Соединения» в настройках блока.', 'If you cannot catch a connection dot with the mouse, open "Connections" in the block settings.'),
    ],
    graph: {
      palette: ['llm'],
      nodeDefaults: (lang) => ({ llm: { prompt: L(lang, 'Ответь клиенту на обращение:\n{{input}}', 'Reply to the customer request:\n{{input}}') } }),
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['out', 'output', 620, 140, {}, true],
        ],
        [],
      ),
    },
    tutorial: [
      {
        id: 'add',
        title: t('Добавьте блок LLM', 'Add an LLM block'),
        hint: t('В палитре слева кликните по блоку «LLM».', 'Click the "LLM" block in the palette on the left.'),
        done: (g) => g.nodes.some((n) => n.type === 'llm'),
      },
      {
        id: 'link-in',
        title: t('Соедините Вход с LLM', 'Connect Input to the LLM'),
        hint: t('Потяните от правой точки блока «Вход» к левой точке блока LLM. Или выберите «Вход» и откройте «Соединения».', 'Drag from the right dot of "Input" to the left dot of the LLM block. Or select "Input" and open "Connections".'),
        done: (g) => linked(g, 'input', 'llm'),
      },
      {
        id: 'link-out',
        title: t('Соедините LLM с Выходом', 'Connect the LLM to Output'),
        hint: t('То же самое от блока LLM к блоку «Выход».', 'The same from the LLM block to the "Output" block.'),
        done: (g) => linked(g, 'llm', 'output'),
      },
      {
        id: 'role',
        title: t('Задайте роль в System-промпте', 'Set a role in the System prompt'),
        hint: t('Кликните по блоку LLM и заполните поле «System-промпт (роль)»: хотя бы три слова.', 'Click the LLM block and fill in the "System prompt (role)" field: at least three words.'),
        done: (g) => g.nodes.some((n) => n.type === 'llm' && String(n.data.system ?? '').trim().split(/\s+/).filter(Boolean).length >= 3),
      },
      {
        id: 'run',
        title: t('Запустите тесты', 'Run the tests'),
        hint: t('Нажмите «▶ Запустить тесты» над полем.', 'Press "▶ Run tests" above the canvas.'),
        done: (_g, ctx) => ctx.ran,
      },
      {
        id: 'pass',
        title: t('Добейтесь зелёного результата', 'Get a green result'),
        hint: t('Если тест не прошёл, посмотрите справа от результатов «Что заметила модель»: нужна роль и промпт «ответь клиенту».', 'If a test failed, check "What the model noticed": it needs a role and a "reply to the customer" prompt.'),
        done: (_g, ctx) => ctx.passed,
      },
    ],
    tests: [
      { id: 'a', input: t('Не работает принтер на третьем этаже.', 'The printer on the third floor does not work.'), checks: [detect('greeting'), detect('signature')] },
      { id: 'b', input: t('Подскажите, как заказать пропуск для гостя?', 'How do I order a guest pass?'), checks: [detect('greeting'), detect('signature')] },
    ],
    stars: { two: { metric: 'tokens', max: 220 }, three: { metric: 'nodes', max: 3 } },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['llm', 'llm', 300, 140, { system: L(lang, 'Ты — вежливый сотрудник службы поддержки.', 'You are a polite support team employee.'), prompt: L(lang, 'Ответь клиенту на обращение:\n{{input}}', 'Reply to the customer request:\n{{input}}') }],
            ['out', 'output', 620, 140],
          ],
          [['in', 'llm'], ['llm', 'out']],
        ),
    },
  },
  {
    id: 'l10',
    num: 10,
    module: 2,
    kind: 'graph',
    title: t('Цепочка промптов (prompt chaining)', 'Prompt chaining'),
    goal: t(
      'Ответ клиенту должен содержать ключ задачи, конкретные шаги и срок решения по приоритету.',
      'The customer reply must contain the issue key, concrete steps and the resolution time for its priority.',
    ),
    theory: t(
      `## Workflow: несколько вызовов LLM по заранее известной схеме

Одна большая инструкция «прочитай, пойми, посчитай, напиши» — частая причина плохих ответов. Надёжнее разбить работу на **шаги**, где каждый вызов LLM делает одно дело, а выход шага становится входом следующего:

\`\`\`
обращение → [LLM: извлечь факты в JSON] → [LLM: написать ответ по фактам] → клиенту
\`\`\`

Это **prompt chaining** — первый паттерн из статьи Anthropic «Building Effective Agents». Плюсы: каждый шаг проще, его легко проверить и улучшить отдельно. Минус — больше вызовов, больше задержка.

**Workflow или агент.** В workflow путь данных заранее задаёт разработчик: блоки и связи известны до запуска. В агенте (модуль 3) путь выбирает сама модель. Workflow предсказуемее и дешевле, поэтому весь модуль 2 посвящён им.

Правило этого мира: модель пишет срок решения, только если знает **priority**, и конкретные шаги, только если знает **category**.`,
      `## Workflow: several LLM calls in a predefined scheme

One big instruction "read, understand, calculate, write" often leads to poor answers. It's more reliable to split the work into **steps**, where each LLM call does one thing and its output feeds the next:

\`\`\`
ticket → [LLM: extract facts as JSON] → [LLM: write a reply from the facts] → customer
\`\`\`

This is **prompt chaining** — the first pattern from Anthropic's "Building Effective Agents". Pros: each step is simpler and can be checked and improved separately. Cons: more calls, more latency.

**Workflow or agent.** In a workflow the developer fixes the data path in advance: blocks and links are known before the run. In an agent (module 3) the model chooses the path itself. Workflows are more predictable and cheaper, so all of module 2 is about them.

Rule of this world: the model writes the resolution time only when it knows **priority**, and concrete steps only when it knows **category**.`,
    ),
    hints: [
      t('Добавьте перед ответом LLM, которая извлекает JSON с полями key, priority, category.', 'Add an LLM before the reply that extracts JSON with fields key, priority, category.'),
      t('Второй LLM-блок получает JSON и пишет ответ клиенту.', 'The second LLM block gets the JSON and writes the reply.'),
    ],
    graph: {
      palette: ['llm'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 120, {}, true],
            ['reply', 'llm', 280, 120, { label: L(lang, 'Ответ', 'Reply'), prompt: L(lang, 'Напиши ответ клиенту:\n{{input}}', 'Write a reply to the customer:\n{{input}}') }],
            ['out', 'output', 600, 120, {}, true],
          ],
          [['in', 'reply'], ['reply', 'out']],
        ),
    },
    tests: [
      { id: 'a', input: t('SUP-101: VPN не работает у всех сотрудников офиса с утра.', 'SUP-101: VPN is down for all office employees since the morning.'), checks: [detect('key'), stepsFor('bug'), etaFor('P1')] },
      { id: 'b', input: t('SUP-102: нужен доступ к пространству Confluence отдела.', 'SUP-102: I need access to the department Confluence space.'), checks: [detect('key'), stepsFor('access'), etaFor('P2')] },
      { id: 'c', input: t('SUP-104: подскажите, как настроить подпись в почте?', 'SUP-104: how do I set up an email signature?'), checks: [detect('key'), stepsFor('question'), etaFor('P3')] },
    ],
    stars: { two: { metric: 'tokens', max: 520 }, three: { metric: 'nodes', max: 4 } },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 120],
            ['ex', 'llm', 250, 120, { label: L(lang, 'Факты', 'Facts'), prompt: extractPrompt(lang) }],
            ['reply', 'llm', 520, 120, { label: L(lang, 'Ответ', 'Reply'), prompt: replyPrompt(lang) }],
            ['out', 'output', 800, 120],
          ],
          [['in', 'ex'], ['ex', 'reply'], ['reply', 'out']],
        ),
    },
    naive: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 0],
            ['reply', 'llm', 250, 0, { system: L(lang, 'Ты — вежливый сотрудник поддержки.', 'You are a polite support employee.'), prompt: L(lang, 'Напиши ответ клиенту, укажи категорию, приоритет и срок:\n{{input}}', 'Write a reply to the customer with category, priority and resolution time:\n{{input}}') }],
            ['out', 'output', 500, 0],
          ],
          [['in', 'reply'], ['reply', 'out']],
        ),
    },
  },
  {
    id: 'l11',
    num: 11,
    module: 2,
    kind: 'graph',
    title: t('Проверка между шагами (gate)', 'Gates between steps'),
    goal: t(
      'Модель на этом уровне «капризная» (температура 1.2 зафиксирована). Добейтесь валидного JSON с полем key во всех тестах.',
      'The model is "moody" here (temperature fixed at 1.2). Get valid JSON with a key field in every test.',
    ),
    theory: t(
      `## Доверяй, но проверяй — кодом

LLM вероятностна: даже хороший промпт иногда даёт сломанный JSON. Нельзя пускать такой ответ дальше — следующий шаг или программа упадут.

**Gate** — программная проверка между шагами:
- валиден ли JSON и есть ли нужные поля;
- одна ли это метка из списка;
- не пустой ли ответ.

Если проверка не прошла — **повторить** шаг (ветка *fail* обратно в LLM) или отправить на запасной путь. Проверки кодом дешёвые и предсказуемые (на один и тот же ответ всегда один результат), поэтому используйте их везде, где можно.

Интерпретатор: если ветка *fail* ведёт обратно в уже выполненный узел, тот запускается повторно **с тем же входом**. Защита от бесконечного цикла — не более 20 запусков узла.`,
      `## Trust, but verify — with code

An LLM is probabilistic: even a good prompt sometimes produces broken JSON. Such an answer must not go further — the next step or program will crash.

A **gate** is a programmatic check between steps:
- is the JSON valid and are the fields present;
- is it a single label from the list;
- is the answer non-empty.

If the check fails — **retry** the step (the *fail* branch back into the LLM) or take a fallback path. Code checks are cheap and predictable (the same answer always gives the same result), so use them wherever you can.

Interpreter: if the *fail* branch leads back to an already executed node, it runs again **with the same input**. Infinite-loop protection — at most 20 runs per node.`,
    ),
    hints: [
      t('Поставьте «Проверку» между LLM и выходом: режим «валидный JSON», поле key.', 'Put a Gate between the LLM and the output: "valid JSON" mode, field key.'),
      t('Соедините выход fail обратно со входом LLM.', 'Connect the fail output back to the LLM input.'),
    ],
    force: { temperature: 1.2 },
    graph: {
      palette: ['gate'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 120, {}, true],
            ['ex', 'llm', 250, 120, { label: L(lang, 'Извлечь JSON', 'Extract JSON'), prompt: L(lang, 'Извлеки поля и верни JSON с полями key, priority:\n{{input}}', 'Extract fields and return JSON with fields key, priority:\n{{input}}'), temperature: 1.2 }, true],
            ['out', 'output', 700, 120, {}, true],
          ],
          [['in', 'ex'], ['ex', 'out']],
        ),
    },
    tests: ['SUP-101', 'SUP-102', 'SUP-103', 'SUP-105', 'SUP-107', 'SUP-109', 'SUP-110'].map((key, i) => ({
      id: String.fromCharCode(97 + i),
      input: t(`${key}: обращение пользователя номер ${i + 1}, прошу помочь.`, `${key}: user request number ${i + 1}, please help.`),
      checks: [jsonFields({ key })],
    })),
    stars: { two: { metric: 'llmCalls', max: 20 }, three: { metric: 'nodes', max: 4 } },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 120],
            ['ex', 'llm', 250, 120, { label: L(lang, 'Извлечь JSON', 'Extract JSON'), prompt: L(lang, 'Извлеки поля и верни JSON с полями key, priority:\n{{input}}', 'Extract fields and return JSON with fields key, priority:\n{{input}}'), temperature: 1.2 }],
            ['gate', 'gate', 500, 120, { check: 'json', arg: 'key' }],
            ['out', 'output', 750, 120],
          ],
          [['in', 'ex'], ['ex', 'gate'], ['gate', 'out', 'pass'], ['gate', 'ex', 'fail']],
        ),
    },
  },
  {
    id: 'l12',
    num: 12,
    module: 2,
    kind: 'graph',
    title: t('Маршрутизация (routing)', 'Routing'),
    goal: t('Каждое обращение должен обработать профильный специалист: ответ должен содержать шаги именно для его категории.', 'Each request must be handled by the right specialist: the reply must contain steps for its category.'),
    theory: t(
      `## Разные задачи — разные обработчики

Универсальный промпт «на всё» обычно хуже специализированных. **Routing**: сначала классифицировать вход, затем отправить его в ветку, оптимизированную под этот тип.

\`\`\`
обращение → [Маршрутизатор: access / bug / question]
              ├─ access   → [LLM: специалист по доступам]
              ├─ bug      → [LLM: специалист по ошибкам]
              └─ question → [LLM: консультант]
\`\`\`

Плюсы: каждая ветка проще и точнее; разным веткам можно дать разные модели (дешёвую для простых вопросов). Маршрутизатор — это тоже вызов LLM (классификация).

В этом мире LLM пишет профильные шаги, если в **system-промпте** сказано, что она специалист: «Ты — специалист по доступам».`,
      `## Different tasks — different handlers

A one-size-fits-all prompt is usually worse than specialized ones. **Routing**: first classify the input, then send it to a branch optimized for that type.

\`\`\`
ticket → [Router: access / bug / question]
           ├─ access   → [LLM: access specialist]
           ├─ bug      → [LLM: bug specialist]
           └─ question → [LLM: consultant]
\`\`\`

Pros: each branch is simpler and more accurate; branches can use different models (a cheap one for simple questions). The router itself is an LLM call (classification).

In this world the LLM writes specialized steps if its **system prompt** says it's a specialist: "You are an access specialist".`,
    ),
    hints: [
      t('Маршрутизатор с метками access,bug,question; к каждой ветке — своя LLM.', 'A Router with labels access,bug,question; each branch gets its own LLM.'),
      t('System-промпты веток: «Ты — специалист по доступам», «…по ошибкам», «…-консультант по вопросам».', 'Branch system prompts: "You are an access specialist", "...bug specialist", "...question consultant specialist".'),
    ],
    graph: {
      palette: ['router', 'llm'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 160, {}, true],
            ['reply', 'llm', 300, 160, { label: L(lang, 'Универсал', 'Generalist'), prompt: L(lang, 'Ответь клиенту на обращение:\n{{input}}', 'Reply to the customer request:\n{{input}}') }],
            ['out', 'output', 700, 160, {}, true],
          ],
          [['in', 'reply'], ['reply', 'out']],
        ),
    },
    tests: [
      { id: 'a', input: t('Нет доступа к Jira, пишет «недостаточно прав».', 'No access to Jira, it says "insufficient permissions".'), checks: [stepsFor('access')] },
      { id: 'b', input: t('Ошибка 500 при сохранении задачи.', 'Error 500 when saving an issue.'), checks: [stepsFor('bug')] },
      { id: 'c', input: t('Подскажите, где найти шаблон заявки?', 'Where can I find the request template?'), checks: [stepsFor('question')] },
      { id: 'd', input: t('Пропал доступ к папке отдела.', 'Lost access to the department folder.'), checks: [stepsFor('access')] },
    ],
    stars: { two: { metric: 'tokens', max: 560 }, three: { metric: 'llmCalls', max: 8 } },
    reference: {
      graph: (lang) => {
        const pr = L(lang, 'Ответь клиенту на обращение:\n{{input}}', 'Reply to the customer request:\n{{input}}');
        return graph(
          [
            ['in', 'input', 0, 160],
            ['router', 'router', 220, 160, { routes: 'access,bug,question' }],
            ['acc', 'llm', 480, 20, { label: 'access', system: L(lang, 'Ты — специалист по доступам.', 'You are an access specialist.'), prompt: pr }],
            ['bug', 'llm', 480, 160, { label: 'bug', system: L(lang, 'Ты — специалист по ошибкам.', 'You are a bug specialist.'), prompt: pr }],
            ['q', 'llm', 480, 300, { label: 'question', system: L(lang, 'Ты — специалист-консультант по вопросам.', 'You are a question consultant specialist.'), prompt: pr }],
            ['out', 'output', 780, 160],
          ],
          [['in', 'router'], ['router', 'acc', 'access'], ['router', 'bug', 'bug'], ['router', 'q', 'question'], ['router', 'q', 'default'], ['acc', 'out'], ['bug', 'out'], ['q', 'out']],
        );
      },
    },
  },
  {
    id: 'l13',
    num: 13,
    module: 2,
    kind: 'graph',
    title: t('Параллелизация и голосование', 'Parallelization and voting'),
    goal: t(
      'Температура зафиксирована на 0.8, и одиночная модель иногда ошибается. Добейтесь верной метки во всех тестах.',
      'Temperature is fixed at 0.8 and a single model sometimes errs. Get the right label in every test.',
    ),
    theory: t(
      `## Спросить несколько раз и сравнить

**Parallelization** — запуск нескольких вызовов LLM одновременно. Две разновидности:
- **Sectioning** — разные части задачи параллельно (например, одна модель проверяет тон, другая — факты).
- **Voting** — одна и та же задача несколько раз, итог — по большинству голосов.

Голосование повышает надёжность, когда отдельные ответы случайно ошибаются: шанс, что ошибутся двое из трёх *одинаково*, намного ниже. Цена — в N раз больше вызовов (но они идут параллельно, поэтому задержка почти не растёт).

Блок «Параллельно» копирует вход во все исходящие ветки, «Слияние» ждёт все ветки и голосует.`,
      `## Ask several times and compare

**Parallelization** means running several LLM calls simultaneously. Two variants:
- **Sectioning** — different parts of a task in parallel (e.g., one model checks tone, another checks facts).
- **Voting** — the same task several times, the result is the majority vote.

Voting increases reliability when individual answers err randomly: the chance that two out of three err *the same way* is much lower. The cost is N times more calls (but they run in parallel, so latency barely grows).

The Parallel block copies the input to all outgoing branches, the Merge block waits for all of them and votes.`,
    ),
    hints: [
      t('Вход → «Параллельно» → пять одинаковых LLM → «Слияние» (голосование) → выход.', 'Input → Parallel → five identical LLMs → Merge (vote) → Output.'),
      t(
        'Копии блока удобно делать кнопкой «Дублировать» в его настройках. Если какой-то тест всё равно падает — добавьте ещё голосующих.',
        "Use the Duplicate button in a block's settings to make copies. If a test still fails, add more voters.",
      ),
    ],
    force: { temperature: 0.8 },
    graph: {
      palette: ['parallel', 'merge', 'llm'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 160, {}, true],
            ['c1', 'llm', 300, 160, { label: L(lang, 'Классификатор', 'Classifier'), prompt: L(lang, 'Классифицируй обращение. Ответь одной меткой: access, bug, question.\n{{input}}', 'Classify the request. Answer with one label: access, bug, question.\n{{input}}'), temperature: 1 }],
            ['out', 'output', 700, 160, {}, true],
          ],
          [['in', 'c1'], ['c1', 'out']],
        ),
    },
    tests: [
      { id: 'a', input: t('Нет доступа к Confluence', 'No access to Confluence'), checks: [equals('access')] },
      { id: 'b', input: t('Ошибка при выгрузке отчёта', 'Error when exporting a report'), checks: [equals('bug')] },
      { id: 'c', input: t('Подскажите, как сменить аватар?', 'How do I change my avatar?'), checks: [equals('question')] },
      { id: 'd', input: t('Не могу войти в портал', 'I cannot log in to the portal'), checks: [equals('access')] },
      { id: 'e', input: t('Падает приложение при запуске', 'The app crashes on start'), checks: [equals('bug')] },
      { id: 'f', input: t('Где посмотреть инструкцию по VPN?', 'Where can I see the VPN instructions?'), checks: [equals('question')] },
      { id: 'g', input: t('Нужны права на редактирование страницы', 'I need edit permission for the page'), checks: [equals('access')] },
      { id: 'h', input: t('Сбой при отправке формы, ошибка 500', 'The form fails to submit, error 500'), checks: [equals('bug')] },
      { id: 'i', input: t('Как добавить коллегу в чат?', 'How do I add a colleague to the chat?'), checks: [equals('question')] },
      { id: 'j', input: t('Нет доступа к общей папке', 'No access to the shared folder'), checks: [equals('access')] },
      { id: 'k', input: t('Не открывается страница отчёта', "The report page won't open"), checks: [equals('bug')] },
      { id: 'l', input: t('Подскажите, где взять шаблон письма?', 'Where can I get an email template?'), checks: [equals('question')] },
      { id: 'm', input: t('Не могу войти в Jira', 'I cannot sign in to Jira'), checks: [equals('access')] },
      { id: 'n', input: t('Ошибка при печати документа', 'Error when printing a document'), checks: [equals('bug')] },
      { id: 'o', input: t('Как поменять пароль в почте?', 'How do I change my mail password?'), checks: [equals('question')] },
      { id: 'p', input: t('Нужен доступ к CRM', 'I need access to CRM'), checks: [equals('access')] },
    ],
    stars: { two: { metric: 'llmCalls', max: 112 }, three: { metric: 'llmCalls', max: 80 } },
    reference: {
      graph: (lang) => {
        const pr = L(lang, 'Классифицируй обращение. Ответь одной меткой: access, bug, question.\n{{input}}', 'Classify the request. Answer with one label: access, bug, question.\n{{input}}');
        return graph(
          [
            ['in', 'input', 0, 160],
            ['par', 'parallel', 180, 160],
            ['c1', 'llm', 380, 0, { label: 'A', prompt: pr, temperature: 1 }],
            ['c2', 'llm', 380, 80, { label: 'B', prompt: pr, temperature: 1 }],
            ['c3', 'llm', 380, 160, { label: 'C', prompt: pr, temperature: 1 }],
            ['c4', 'llm', 380, 240, { label: 'D', prompt: pr, temperature: 1 }],
            ['c5', 'llm', 380, 320, { label: 'E', prompt: pr, temperature: 1 }],
            ['m', 'merge', 640, 160, { mode: 'vote' }],
            ['out', 'output', 840, 160],
          ],
          [
            ['in', 'par'],
            ...(['c1', 'c2', 'c3', 'c4', 'c5'] as const).flatMap((c) => [['par', c], [c, 'm']] as [string, string][]),
            ['m', 'out'],
          ],
        );
      },
    },
  },
];
