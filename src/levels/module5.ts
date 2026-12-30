import type { Lang } from '../core/types';
import { ISSUES } from '../core/world';
import { graph, has, noHallucination, statusOf, t, toolCalled, traceHas } from './helpers';
import type { Check, LevelDef } from './types';

const L = (lang: Lang, ru: string, en: string) => (lang === 'ru' ? ru : en);

const DETAILS: [string, string][] = [
  ['у бухгалтерии с утра не подключается VPN, клиент выдаёт ошибку 809 при каждой попытке входа', 'accounting cannot connect to VPN since morning, the client shows error 809 on every login attempt'],
  ['сотрудник нового отдела просит доступ к пространству Confluence с регламентами и шаблонами', 'an employee of the new department asks for access to the Confluence space with policies and templates'],
  ['в ежемесячном отчёте по продажам неверно считаются итоги по регионам после обновления', 'the monthly sales report miscalculates regional totals after the update'],
  ['пользователь спрашивает, как настроить автоматический ответ в почте на время отпуска', 'a user asks how to set up an automatic email reply for the vacation period'],
  ['выгрузка из 1С за год падает с ошибкой памяти примерно через пять минут работы', 'the yearly 1C export crashes with a memory error after about five minutes'],
  ['на главной странице портала опечатка в названии раздела новостей компании', 'there is a typo in the company news section title on the portal home page'],
  ['клиенты жалуются, что письма от поддержки не доходят до внешних адресов уже второй день', 'customers complain that support emails have not reached external addresses for two days'],
  ['бухгалтерия просит выставить счёт за продление лицензий на следующий год', 'accounting asks to issue an invoice for license renewal for next year'],
  ['Jira открывает задачи очень медленно, страница грузится больше минуты у всех', 'Jira opens issues very slowly, the page takes over a minute to load for everyone'],
  ['пользователь забыл пароль и не может войти, просит сбросить его как можно скорее', 'a user forgot the password and cannot log in, asks to reset it as soon as possible'],];

const batch = (lang: Lang, from: number) =>
  ISSUES.map((i, idx) => `${i.key}: ${DETAILS[(idx + from) % DETAILS.length][lang === 'ru' ? 0 : 1]}`).join('\n');

const allKeys: Check = {
  label: t('в сводке есть все 10 задач', 'the summary covers all 10 issues'),
  test: (r) => ISSUES.every((i) => r.output.includes(i.key)),
};

const workerPrompt = (lang: Lang) => L(lang, 'Кратко изложи обращение:\n{{input}}', 'Summarize the request briefly:\n{{input}}');

const answeredBy = (specialty: string): Check => ({
  label: t(`ответил специалист «${specialty}»`, `answered by the "${specialty}" specialist`),
  test: (r) => r.trace.some((e) => e.kind === 'info' && e.agent && e.meta?.specialty === specialty),
});

const specialist = (id: string, specialty: string, x: number, y: number, extra: Record<string, any> = {}): [string, 'agent', number, number, Record<string, any>] => [
  id,
  'agent',
  x,
  y,
  { name: id, specialty, ...extra },];

export const module5: LevelDef[] = [
  {
    id: 'l24',
    num: 24,
    module: 5,
    kind: 'graph',
    title: t('Оркестратор и исполнители', 'Orchestrator-workers'),
    goal: t('Составьте сводку по пачке из 10 обращений: в ней должны быть все задачи.', 'Summarize a batch of 10 requests: every issue must be present.'),
    theory: t(
      `## Когда задачу нельзя решить одним вызовом

В игре окно модели маленькое, и пачка из 10 обращений в него не помещается: начало «выпадает» (уровень {L:l04}).

**Orchestrator-workers**: центральная LLM-оркестратор **сама** разбивает задачу на подзадачи, раздаёт их исполнителям (workers) и собирает результаты.

\`\`\`
             ┌→ worker: SUP-101 ┐
задача → оркестратор → worker: SUP-102 → синтез → итог
             └→ worker: …       ┘
\`\`\`

Отличие от параллелизации (уровень {L:l13}): там ветки заданы заранее, здесь число и содержание подзадач определяет оркестратор по входу. Это уже **мультиагентная система**: несколько LLM-участников с разными ролями.

Подключите исполнителя к **нижнему** выходу оркестратора (команда). Исполнителем может быть LLM или агент.`,
      `## When one call can't do it

In the game the model window is small, and a batch of 10 requests does not fit: the beginning "falls out" (level {L:l04}).

**Orchestrator-workers**: a central orchestrator LLM **itself** breaks the task into subtasks, hands them to workers and collects the results.

\`\`\`
              ┌→ worker: SUP-101 ┐
task → orchestrator → worker: SUP-102 → synthesis → result
              └→ worker: …       ┘
\`\`\`

Unlike parallelization (level {L:l13}), where branches are predefined, here the orchestrator decides the number and content of subtasks from the input. This is already a **multi-agent system**: several LLM participants with different roles.

Connect a worker to the orchestrator's **bottom** output (team). A worker can be an LLM or an agent.`,
    ),
    hints: [
      t('Вход → Оркестратор → Выход; LLM-исполнитель подключите к нижнему выходу оркестратора.', "Input → Orchestrator → Output; connect an LLM worker to the orchestrator's bottom output."),
      t('Исполнителю хватит дешёвой модели small.', 'A cheap small model is enough for the worker.'),
    ],
    graph: {
      palette: ['orchestrator', 'llm'],
      initial: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140, {}, true],
            ['llm', 'llm', 300, 140, { label: L(lang, 'Сводка', 'Summary'), prompt: L(lang, 'Кратко изложи все обращения:\n{{input}}', 'Summarize all requests briefly:\n{{input}}') }],
            ['out', 'output', 640, 140, {}, true],
          ],
          [['in', 'llm'], ['llm', 'out']],
        ),
    },
    tests: [
      { id: 'a', input: { ru: batch('ru', 0), en: batch('en', 0) }, checks: [allKeys] },
      { id: 'b', input: { ru: batch('ru', 3), en: batch('en', 3) }, checks: [allKeys] },
    ],
    stars: { two: { metric: 'cost', max: 60 }, three: { metric: 'cost', max: 25 } },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['orch', 'orchestrator', 250, 140, { model: 'small' }],
            ['w', 'llm', 250, 330, { label: 'worker', prompt: workerPrompt(lang), model: 'small' }],
            ['out', 'output', 560, 140],
          ],
          [['in', 'orch'], ['orch', 'out'], ['orch', 'w', 'team']],
        ),
    },
  },
  {
    id: 'l25',
    num: 25,
    module: 5,
    kind: 'graph',
    title: t('Супервизор и команда специалистов', 'Supervisor and a team of specialists'),
    goal: t(
      'В одном сообщении — несколько просьб из разных областей. Нужных инструментов 4, а у агента 3 слота: соберите команду.',
      'One message holds several requests from different areas. 4 tools are needed but an agent has 3 slots: build a team.',
    ),
    theory: t(
      `## Иерархия: менеджер и специалисты

Один агент «на все руки» с десятком инструментов путается: чем больше инструментов, тем чаще выбор неверный, тем длиннее промпт. Решение — **специализация**.

**Supervisor** (руководитель):
1. разбивает запрос на части;
2. отдаёт каждую часть агенту с подходящей **специализацией**;
3. проверяет результат и при неудаче переназначает другому;
4. собирает общий ответ.

У каждого специалиста — свои инструменты и короткий промпт. Специализацию агента задайте в его настройках (access, bug, question…), а агентов подключите к нижнему выходу супервизора.`,
      `## Hierarchy: a manager and specialists

A jack-of-all-trades agent with a dozen tools gets confused: the more tools, the more often it picks the wrong one and the longer the prompt. The fix is **specialization**.

The **supervisor**:
1. splits the request into parts;
2. hands each part to an agent with the matching **specialty**;
3. reviews the result and reassigns on failure;
4. assembles the overall answer.

Each specialist has its own tools and a short prompt. Set an agent's specialty in its settings (access, bug, question…) and connect agents to the supervisor's bottom output.`,
    ),
    hints: [
      t('Нужны специалисты: access (idm_request_access), bug (jira_create_bug), question (jira_get_issue + kb_search).', 'You need specialists: access (idm_request_access), bug (jira_create_bug), question (jira_get_issue + kb_search).'),
    ],
    graph: {
      palette: ['supervisor', 'agent', 'tool'],
      tools: ['idm_request_access', 'jira_create_bug', 'jira_get_issue', 'kb_search'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['agent', 'agent', 300, 140, { name: 'agent' }],
          ['out', 'output', 640, 140, {}, true],
        ],
        [['in', 'agent'], ['agent', 'out']],
      ),
    },
    tests: [
      {
        id: 'a',
        input: t('Выдай доступ Петрову к Confluence а также заведи баг: не открывается отчёт по продажам', 'Grant Petrov access to Confluence and also file a bug: the sales report won\u2019t open'),
        checks: [toolCalled('idm_request_access'), toolCalled('jira_create_bug'), has(t('заявка и баг созданы', 'request and bug created'), 'IDM-501', 'BUG-77')],
      },
      {
        id: 'b',
        input: t('Какой статус SUP-105 а также как выгружать 1С по месяцам?', 'What is the status of SUP-105 and also how to export 1C month by month?'),
        checks: [statusOf('SUP-105'), has(t('ссылка на KB-4', 'cites KB-4'), 'KB-4'), noHallucination],
      },
      {
        id: 'c',
        input: t('Оформи доступ Сидорову к VPN а также какой статус SUP-101?', 'Request VPN access for Sidorov and also what is the status of SUP-101?'),
        checks: [has(t('заявка создана', 'request created'), 'IDM-501'), statusOf('SUP-101'), noHallucination],
      },
    ],
    stars: { two: { metric: 'cost', max: 160 }, three: { metric: 'nodes', max: 10 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['sup', 'supervisor', 250, 140],
          specialist('access', 'access', 60, 340),
          specialist('bug', 'bug', 300, 340),
          specialist('question', 'question', 540, 340),
          ['t1', 'tool', 60, 520, { tool: 'idm_request_access' }],
          ['t2', 'tool', 300, 520, { tool: 'jira_create_bug' }],
          ['t3', 'tool', 480, 520, { tool: 'jira_get_issue' }],
          ['t4', 'tool', 660, 520, { tool: 'kb_search' }],
          ['out', 'output', 600, 140],
        ],
        [
          ['in', 'sup'],
          ['sup', 'out'],
          ['sup', 'access', 'team'],
          ['sup', 'bug', 'team'],
          ['sup', 'question', 'team'],
          ['t1', 'access', 'attach'],
          ['t2', 'bug', 'attach'],
          ['t3', 'question', 'attach'],
          ['t4', 'question', 'attach'],
        ],
      ),
    },
  },
  {
    id: 'l26',
    num: 26,
    module: 5,
    kind: 'graph',
    title: t('Передача диалога (handoffs)', 'Handoffs'),
    goal: t('Диспетчер должен передать каждого клиента профильному специалисту, и ответить должен именно специалист.', 'The triage agent must hand each customer to the right specialist, and the specialist must answer.'),
    theory: t(
      `## «Соединяю со специалистом»

**Handoff** — агент передаёт весь разговор другому агенту, и дальше общается уже тот. Так устроены многие службы поддержки: первая линия (triage) определяет тему и переводит клиента.

Отличие от супервизора: супервизор **остаётся главным** и собирает результаты подчинённых; при handoff управление **переходит** к специалисту.

Когда использовать:
- темы сильно различаются по знаниям и инструментам;
- диалог долгий, и специалист должен вести его сам.

Соедините выход «передача» агента-диспетчера (снизу) со входом специалистов. Специализацию задайте в настройках каждого агента.`,
      `## "Connecting you to a specialist"

A **handoff** is when an agent passes the whole conversation to another agent, which then continues. Many support desks work like this: the first line (triage) identifies the topic and transfers the customer.

Unlike a supervisor: a supervisor **stays in charge** and collects subordinates' results; with a handoff, control **moves** to the specialist.

When to use:
- topics differ greatly in knowledge and tools;
- the dialog is long and the specialist should lead it.

Connect the triage agent's "handoff" output (bottom) to the specialists' inputs. Set the specialty in each agent's settings.`,
    ),
    hints: [
      t('Диспетчер (specialty: triage) без инструментов + три специалиста: access, question, billing.', 'Triage agent (specialty: triage) without tools + three specialists: access, question, billing.'),
      t('Доступам нужен idm_request_access, остальным — jira_get_issue.', 'Access needs idm_request_access, the others need jira_get_issue.'),
    ],
    graph: {
      palette: ['agent', 'tool'],
      tools: ['idm_request_access', 'jira_get_issue', 'kb_search'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['triage', 'agent', 300, 140, { name: 'triage', specialty: 'triage' }],
          ['out', 'output', 640, 140, {}, true],
        ],
        [['in', 'triage'], ['triage', 'out']],
      ),
    },
    tests: [
      { id: 'a', input: t('Не могу войти в Confluence, нужен доступ.', 'I cannot log in to Confluence, I need access.'), checks: [answeredBy('access'), has(t('заявка создана', 'request created'), 'IDM-501')] },
      { id: 'b', input: t('Какой статус задачи SUP-107?', 'What is the status of issue SUP-107?'), checks: [answeredBy('question'), statusOf('SUP-107')] },
      { id: 'c', input: t('Пришёл счёт за лицензии SUP-108, какой статус оплаты?', 'Got the license invoice SUP-108, what is the payment status?'), checks: [answeredBy('billing'), statusOf('SUP-108')] },
    ],
    stars: { two: { metric: 'tokens', max: 1000 }, three: { metric: 'nodes', max: 9 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['triage', 'agent', 220, 140, { name: 'triage', specialty: 'triage' }],
          specialist('access', 'access', 60, 340),
          specialist('question', 'question', 300, 340),
          specialist('billing', 'billing', 540, 340),
          ['t1', 'tool', 60, 520, { tool: 'idm_request_access' }],
          ['t2', 'tool', 300, 520, { tool: 'jira_get_issue' }],
          ['t3', 'tool', 540, 520, { tool: 'jira_get_issue' }],
          ['out', 'output', 600, 140],
        ],
        [
          ['in', 'triage'],
          ['triage', 'out'],
          ['triage', 'access', 'handoff'],
          ['triage', 'question', 'handoff'],
          ['triage', 'billing', 'handoff'],
          ['t1', 'access', 'attach'],
          ['t2', 'question', 'attach'],
          ['t3', 'billing', 'attach'],
        ],
      ),
    },
  },
  {
    id: 'l27',
    num: 27,
    module: 5,
    kind: 'graph',
    title: t('Общая доска (blackboard)', 'Blackboard'),
    goal: t(
      'Два исследователя с узкими ролями пишут находки на общую доску: один узнаёт статус в Jira, другой ищет обходной путь в базе знаний.',
      'Two narrowly-scoped researchers write findings to a shared board: one gets the Jira status, the other finds a workaround in the KB.',
    ),
    theory: t(
      `## Общее пространство вместо цепочки

**Blackboard** (общая доска) — паттерн, где агенты не передают сообщения друг другу по цепочке, а пишут находки в **общее хранилище**. Каждый видит, что уже известно, и добавляет своё. Итоговый ответ собирается из доски.

Похожая идея — **дебаты**: несколько агентов предлагают ответы, критикуют друг друга на доске, а судья выбирает лучший.

Важный приём для любой команды агентов — **узкая роль**. Если в system-промпте агента сказано «отвечай **только** за статус в Jira», он не берётся за чужие части задачи и не выдумывает то, для чего у него нет инструментов.`,
      `## A shared space instead of a chain

**Blackboard** is a pattern where agents don't pass messages along a chain but write findings to a **shared store**. Everyone sees what is already known and adds their part. The final answer is assembled from the board.

A related idea is **debate**: several agents propose answers, criticize each other on the board, and a judge picks the best.

An important trick for any agent team is a **narrow role**. If an agent's system prompt says "you handle **only** the Jira status", it won't take on other parts and won't make up what it has no tools for.`,
    ),
    hints: [
      t('Вход → два агента → «Общая доска» → Выход.', 'Input → two agents → Blackboard → Output.'),
      t('System агентов: «Отвечай только за статус в Jira» и «Отвечай только за поиск в базе знаний».', 'Agent systems: "You handle only the Jira status" and "You handle only knowledge base search".'),
    ],
    graph: {
      palette: ['agent', 'tool', 'blackboard'],
      tools: ['jira_get_issue', 'kb_search'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['out', 'output', 760, 140, {}, true],
        ],
        [],
      ),
    },
    tests: [
      {
        id: 'a',
        input: t('Когда исправят выгрузку 1С (SUP-105) и есть ли обходной путь?', 'When will the 1C export (SUP-105) be fixed and is there a workaround?'),
        checks: [
          statusOf('SUP-105'),
          has(t('обходной путь из KB-4', 'workaround from KB-4'), 'KB-4'),
          noHallucination,
          traceHas(t('на доске ≥2 записей разных агентов', 'the board has ≥2 entries from different agents'), (r) =>
            r.trace.some((e) => e.kind === 'merge' && /доска: [2-9]|board: [2-9]/.test(e.text)),
          ),
        ],
      },
    ],
    stars: { two: { metric: 'tokens', max: 600 }, three: { metric: 'nodes', max: 7 } },
    reference: {
      graph: (lang) =>
        graph(
          [
            ['in', 'input', 0, 140],
            ['jira', 'agent', 260, 20, { name: 'jira', system: L(lang, 'Отвечай только за статус в Jira.', 'You handle only the Jira status.') }],
            ['kb', 'agent', 260, 260, { name: 'kb', system: L(lang, 'Отвечай только за поиск в базе знаний.', 'You handle only knowledge base search.') }],
            ['tj', 'tool', 60, 20, { tool: 'jira_get_issue' }],
            ['tk', 'tool', 60, 360, { tool: 'kb_search' }],
            ['board', 'blackboard', 520, 140],
            ['out', 'output', 760, 140],
          ],
          [['in', 'jira'], ['in', 'kb'], ['jira', 'board'], ['kb', 'board'], ['board', 'out'], ['tj', 'jira', 'attach'], ['tk', 'kb', 'attach']],
        ),
    },
  },
  {
    id: 'l28',
    num: 28,
    module: 5,
    kind: 'graph',
    title: t('Протоколы MCP и A2A', 'MCP and A2A protocols'),
    goal: t(
      'Одному агенту нужно 4 инструмента из разных систем, а слотов 3. Подключите инструменты через MCP-серверы (1 сервер = 1 слот).',
      'One agent needs 4 tools from different systems but has 3 slots. Connect tools via MCP servers (1 server = 1 slot).',
    ),
    theory: t(
      `## Стандарты вместо самописных интеграций

**MCP (Model Context Protocol)** — открытый протокол, по которому агент подключается к **серверу инструментов**. Сервер сам сообщает список своих инструментов (\`tools/list\`), агент вызывает их (\`tools/call\`). Один раз написанный MCP-сервер для Jira подходит любому агенту и любой IDE с поддержкой MCP — как USB для инструментов.

**A2A (Agent-to-Agent)** — протокол для общения агентов **разных систем и вендоров**: агент публикует «карточку» (что умеет), другие агенты отправляют ему задачи и получают результаты. Это стандартизованный вариант handoff/делегирования между организациями.

Итого: MCP — «агент ↔ инструменты», A2A — «агент ↔ агент».

В трассировке видно рукопожатие MCP: \`initialize → tools/list\`.`,
      `## Standards instead of custom integrations

**MCP (Model Context Protocol)** is an open protocol for connecting an agent to a **tool server**. The server announces its tools (\`tools/list\`), the agent calls them (\`tools/call\`). An MCP server for Jira written once works with any agent and any MCP-enabled IDE — like USB for tools.

**A2A (Agent-to-Agent)** is a protocol for agents from **different systems and vendors** to talk: an agent publishes a "card" (what it can do), other agents send it tasks and get results. It's a standardized handoff/delegation between organizations.

In short: MCP is "agent ↔ tools", A2A is "agent ↔ agent".

The trace shows the MCP handshake: \`initialize → tools/list\`.`,
    ),
    hints: [t('Подключите к агенту MCP-серверы jira, idm и kb.', 'Attach the jira, idm and kb MCP servers to the agent.')],
    graph: {
      palette: ['mcp'],
      servers: ['jira', 'kb', 'idm', 'util'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 8 }],
          ['out', 'output', 640, 140, {}, true],
        ],
        [['in', 'agent'], ['agent', 'out']],
      ),
    },
    tests: [
      {
        id: 'a',
        input: t(
          'Выдай доступ Петрову к VPN, заведи баг: не открывается портал, скажи статус SUP-101 и найди в базе знаний инструкцию по VPN',
          'Grant Petrov access to VPN, file a bug: the portal won\u2019t open, tell the status of SUP-101 and find VPN instructions in the knowledge base',
        ),
        checks: [
          has(t('заявка и баг созданы', 'request and bug created'), 'IDM-501', 'BUG-77'),
          statusOf('SUP-101'),
          has(t('инструкция KB-1', 'KB-1 instructions'), 'KB-1'),
          noHallucination,
          traceHas(t('использован MCP', 'MCP was used'), (r) => r.trace.some((e) => e.kind === 'mcp')),
        ],
      },
    ],
    stars: { two: { metric: 'nodes', max: 6 }, three: { metric: 'tokens', max: 1100 } },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 8 }],
          ['m1', 'mcp', 150, 330, { server: 'jira' }],
          ['m2', 'mcp', 330, 330, { server: 'idm' }],
          ['m3', 'mcp', 510, 330, { server: 'kb' }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['m1', 'agent', 'attach'], ['m2', 'agent', 'attach'], ['m3', 'agent', 'attach']],
      ),
    },
  },
  {
    id: 'teamcost',
    num: 0,
    module: 5,
    kind: 'graph',
    title: t('Команда или одиночка: считаем цену', 'A team or a loner: counting the cost'),
    goal: t(
      'Обработайте три обычных запроса (доступ, баг, статус задачи) как можно дешевле. Команда из уровня {L:l25} справится, но она не обязательно лучший выбор.',
      'Handle three ordinary requests (access, bug, issue status) as cheaply as possible. The team from level {L:l25} copes, but it is not necessarily the best choice.',
    ),
    theory: t(
      `## Команда не бесплатна

Мультиагентная система добавляет работу: план, передачу подзадач, проверку результата, повторные запуски. По данным Anthropic, система из нескольких агентов тратит примерно в 15 раз больше токенов, чем обычный чат, а одиночный агент примерно в 4 раза больше. Команда окупается, когда одиночка не справляется:
- задача **не помещается в контекст** (уровень {L:l24});
- нужны **разные специализации**, а инструментов больше, чем слотов у одного агента;
- подзадачи **независимы** и их выгодно вести параллельно.

Здесь каждый запрос требует одного инструмента из трёх, и все три влезают в слоты одного агента. Значит, команда платит за координацию, но ничего за неё не получает.

Выбирайте архитектуру по метрикам, а не по моде. После запуска ниже появится сравнение вашего решения с командой «супервизор + три специалиста».`,
      `## A team is not free

A multi-agent system adds work: a plan, handing off subtasks, reviewing results, reruns. According to Anthropic, a multi-agent system uses about 15 times more tokens than a regular chat, and a single agent about 4 times more. A team pays off when a loner cannot cope:
- the task **does not fit the context** (level {L:l24});
- you need **different specializations** and have more tools than one agent has slots;
- subtasks are **independent** and worth running in parallel.

Here each request needs one tool of three, and all three fit into one agent's slots. So the team pays for coordination and gets nothing for it.

Choose the architecture by metrics, not by fashion. After a run, a comparison of your solution with the "supervisor + three specialists" team appears below.`,
    ),
    hints: [
      t('Одному агенту хватит трёх слотов: idm_request_access, jira_create_bug, jira_get_issue.', 'Three slots are enough for one agent: idm_request_access, jira_create_bug, jira_get_issue.'),
      t('Каждый лишний уровень (супервизор, специалисты) добавляет вызовы LLM: смотрите «Метрики».', 'Each extra layer (supervisor, specialists) adds LLM calls: check "Metrics".'),
    ],
    graph: {
      palette: ['agent', 'tool', 'supervisor', 'mcp'],
      tools: ['idm_request_access', 'jira_create_bug', 'jira_get_issue', 'kb_search'],
      servers: ['jira', 'kb', 'idm'],
      initial: graph(
        [
          ['in', 'input', 0, 140, {}, true],
          ['out', 'output', 640, 140, {}, true],
        ],
        [],
      ),
    },
    tests: [
      { id: 'a', input: t('Выдай доступ Петрову к Confluence', 'Grant Petrov access to Confluence'), checks: [has(t('заявка создана', 'request created'), 'IDM-501'), noHallucination] },
      { id: 'b', input: t('Заведи баг: не открывается отчёт по продажам', "File a bug: the sales report won't open"), checks: [has(t('баг заведён', 'bug created'), 'BUG-77'), noHallucination] },
      { id: 'c', input: t('Какой статус задачи SUP-105?', 'What is the status of issue SUP-105?'), checks: [statusOf('SUP-105'), noHallucination] },
    ],
    stars: { two: { metric: 'cost', max: 60 }, three: { metric: 'cost', max: 50 } },
    baseline: {
      name: t('Команда: супервизор + три специалиста', 'Team: supervisor + three specialists'),
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['sup', 'supervisor', 250, 140],
          specialist('access', 'access', 60, 340),
          specialist('bug', 'bug', 300, 340),
          specialist('question', 'question', 540, 340),
          ['t1', 'tool', 60, 520, { tool: 'idm_request_access' }],
          ['t2', 'tool', 300, 520, { tool: 'jira_create_bug' }],
          ['t3', 'tool', 540, 520, { tool: 'jira_get_issue' }],
          ['out', 'output', 600, 140],
        ],
        [
          ['in', 'sup'],
          ['sup', 'out'],
          ['sup', 'access', 'team'],
          ['sup', 'bug', 'team'],
          ['sup', 'question', 'team'],
          ['t1', 'access', 'attach'],
          ['t2', 'bug', 'attach'],
          ['t3', 'question', 'attach'],
        ],
      ),
    },
    reference: {
      graph: graph(
        [
          ['in', 'input', 0, 140],
          ['agent', 'agent', 300, 140, { name: 'agent', maxSteps: 6 }],
          ['t1', 'tool', 120, 330, { tool: 'idm_request_access' }],
          ['t2', 'tool', 330, 330, { tool: 'jira_create_bug' }],
          ['t3', 'tool', 540, 330, { tool: 'jira_get_issue' }],
          ['out', 'output', 640, 140],
        ],
        [['in', 'agent'], ['agent', 'out'], ['t1', 'agent', 'attach'], ['t2', 'agent', 'attach'], ['t3', 'agent', 'attach']],
      ),
    },
  },
];
