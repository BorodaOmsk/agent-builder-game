import type { L10n } from '../core/types';

export const API_DOC: L10n = {
  ru: `Код определяет функцию \`solve(input)\`: она вызывается для каждого теста и возвращает ответ (строку).

- \`llm({ prompt, input, system, temperature, model })\` — вызов модели; в Python: \`llm(prompt, input=..., system=..., temperature=..., model=...)\`
- \`tool(name, args)\` — вызов инструмента (\`args\` — объект или текст, из которого извлекаются аргументы)
- \`retrieve(query, k)\` — поиск по базе знаний, возвращает «Контекст + Вопрос»
- \`guard(mode, text)\` — фильтр \`pii\` / \`injection\` / \`secret\`, возвращает \`{ ok, text }\`
- \`check(kind, text, arg)\` — проверка \`json\` / \`label\` / \`nonempty\` / \`contains\`
- \`route(text, { labels })\` — классификация в одну из меток (Python: \`route(text, labels)\`)
- \`vote(values)\`, \`concat(values)\`, \`board([{ name, text }])\` — слияние результатов
- \`evaluate(draft, { criteria })\` — оценщик, возвращает \`{ pass, feedback }\`
- \`agent(task, { tools, mcp, maxSteps, memory, retriever, human, specialty, handoffs, system, model })\` — агент ReAct (Python: \`agent(task, tools=[...], maxSteps=4)\`)
- \`orchestrate(task, { workers })\`, \`supervise(task, { workers })\` — мультиагентные паттерны; \`workers\` — список \`{ kind: 'llm', llm: {...} }\` или \`{ kind: 'agent', agent: {...} }\`
- \`log(...)\` / \`print(...)\` — запись в трассировку

Инструменты: \`jira_get_issue\`, \`get_oncall\`, \`assign_issue\`, \`close_issue\` (рискованный), \`jira_create_bug\`, \`kb_search\`, \`idm_request_access\`, \`calculator\`. MCP-серверы: \`jira\`, \`kb\`, \`idm\`, \`util\`.`,
  en: `Your code defines \`solve(input)\`: it is called for every test and returns the answer (a string).

- \`llm({ prompt, input, system, temperature, model })\` — a model call; in Python: \`llm(prompt, input=..., system=..., temperature=..., model=...)\`
- \`tool(name, args)\` — a tool call (\`args\` is an object or text to extract arguments from)
- \`retrieve(query, k)\` — knowledge base search, returns "Context + Question"
- \`guard(mode, text)\` — \`pii\` / \`injection\` / \`secret\` filter, returns \`{ ok, text }\`
- \`check(kind, text, arg)\` — \`json\` / \`label\` / \`nonempty\` / \`contains\` check
- \`route(text, { labels })\` — classify into one of the labels (Python: \`route(text, labels)\`)
- \`vote(values)\`, \`concat(values)\`, \`board([{ name, text }])\` — merge results
- \`evaluate(draft, { criteria })\` — evaluator, returns \`{ pass, feedback }\`
- \`agent(task, { tools, mcp, maxSteps, memory, retriever, human, specialty, handoffs, system, model })\` — a ReAct agent (Python: \`agent(task, tools=[...], maxSteps=4)\`)
- \`orchestrate(task, { workers })\`, \`supervise(task, { workers })\` — multi-agent patterns; \`workers\` is a list of \`{ kind: 'llm', llm: {...} }\` or \`{ kind: 'agent', agent: {...} }\`
- \`log(...)\` / \`print(...)\` — write to the trace

Tools: \`jira_get_issue\`, \`get_oncall\`, \`assign_issue\`, \`close_issue\` (risky), \`jira_create_bug\`, \`kb_search\`, \`idm_request_access\`, \`calculator\`. MCP servers: \`jira\`, \`kb\`, \`idm\`, \`util\`.`,
};
