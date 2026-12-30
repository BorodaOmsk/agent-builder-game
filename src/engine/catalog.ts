import type { L10n } from '../core/types';
import type { NodeType } from './types';

export interface ParamOption {
  value: string;
  label: L10n;
}

export interface ParamDef {
  key: string;
  label: L10n;
  type: 'text' | 'textarea' | 'number' | 'select' | 'checkbox';
  /** 'tools' / 'servers' — варианты берутся из настроек уровня. */
  options?: ParamOption[] | 'tools' | 'servers';
  min?: number;
  max?: number;
  step?: number;
}

export interface NodeDef {
  type: NodeType;
  label: L10n;
  icon: string;
  color: string;
  description: L10n;
  defaults: () => Record<string, any>;
  params: ParamDef[];
  hasIn: boolean;
  outputs: (data: Record<string, any>) => string[];
  attach?: boolean;
  team?: boolean;
  handoff?: boolean;
  acceptsAttach?: boolean;
}

const MODEL_OPTS: ParamOption[] = [
  { value: 'large', label: { ru: 'large (умная, дорогая)', en: 'large (smart, expensive)' } },
  { value: 'small', label: { ru: 'small (быстрая, дешёвая)', en: 'small (fast, cheap)' } },
];
const SPECIALTY_OPTS: ParamOption[] = [
  { value: '', label: { ru: '— универсал —', en: '— generalist —' } },
  { value: 'triage', label: { ru: 'диспетчер (triage)', en: 'triage' } },
  { value: 'access', label: { ru: 'доступы (access)', en: 'access' } },
  { value: 'bug', label: { ru: 'ошибки (bug)', en: 'bugs (bug)' } },
  { value: 'question', label: { ru: 'консультации (question)', en: 'questions (question)' } },
  { value: 'billing', label: { ru: 'оплата (billing)', en: 'billing' } },
];

const P = {
  system: { key: 'system', label: { ru: 'System-промпт (роль)', en: 'System prompt (role)' }, type: 'textarea' } as ParamDef,
  prompt: { key: 'prompt', label: { ru: 'Промпт ({{input}} — входные данные)', en: 'Prompt ({{input}} — input data)' }, type: 'textarea' } as ParamDef,
  temperature: { key: 'temperature', label: { ru: 'Температура', en: 'Temperature' }, type: 'number', min: 0, max: 2, step: 0.1 } as ParamDef,
  model: { key: 'model', label: { ru: 'Модель', en: 'Model' }, type: 'select', options: MODEL_OPTS } as ParamDef,
  label: { key: 'label', label: { ru: 'Название', en: 'Name' }, type: 'text' } as ParamDef,
};

export const CATALOG: Record<NodeType, NodeDef> = {
  input: {
    type: 'input', icon: '📥', color: '#64748b', label: { ru: 'Вход', en: 'Input' },
    description: { ru: 'Сюда приходит тестовое обращение', en: 'The test request arrives here' },
    defaults: () => ({}), params: [], hasIn: false, outputs: () => ['out'],
  },
  output: {
    type: 'output', icon: '📤', color: '#64748b', label: { ru: 'Выход', en: 'Output' },
    description: { ru: 'Итоговый ответ системы', en: 'Final system answer' },
    defaults: () => ({}), params: [], hasIn: true, outputs: () => [],
  },
  llm: {
    type: 'llm', icon: '🧠', color: '#7c3aed', label: { ru: 'LLM', en: 'LLM' },
    description: { ru: 'Один вызов языковой модели', en: 'A single language model call' },
    defaults: () => ({ label: '', system: '', prompt: '{{input}}', temperature: 0, model: 'large' }),
    params: [P.label, P.system, P.prompt, P.temperature, P.model], hasIn: true, outputs: () => ['out'],
  },
  gate: {
    type: 'gate', icon: '🚦', color: '#0891b2', label: { ru: 'Проверка (gate)', en: 'Gate' },
    description: { ru: 'Программная проверка результата: pass / fail', en: 'Programmatic check: pass / fail' },
    defaults: () => ({ check: 'json', arg: '' }),
    params: [
      { key: 'check', label: { ru: 'Что проверять', en: 'Check' }, type: 'select', options: [
        { value: 'json', label: { ru: 'валидный JSON (+поля)', en: 'valid JSON (+fields)' } },
        { value: 'label', label: { ru: 'одна метка категории', en: 'single category label' } },
        { value: 'nonempty', label: { ru: 'не пусто', en: 'not empty' } },
        { value: 'contains', label: { ru: 'содержит текст', en: 'contains text' } },
      ] },
      { key: 'arg', label: { ru: 'Поля через запятую / текст', en: 'Fields (comma separated) / text' }, type: 'text' },
    ],
    hasIn: true, outputs: () => ['pass', 'fail'],
  },
  router: {
    type: 'router', icon: '🔀', color: '#0891b2', label: { ru: 'Маршрутизатор', en: 'Router' },
    description: { ru: 'LLM классифицирует вход и отправляет в нужную ветку', en: 'LLM classifies input and picks a branch' },
    defaults: () => ({ routes: 'access,bug,question', model: 'large', temperature: 0 }),
    params: [{ key: 'routes', label: { ru: 'Метки веток через запятую', en: 'Branch labels (comma separated)' }, type: 'text' }, P.model],
    hasIn: true,
    outputs: (d) => [...String(d.routes ?? '').split(',').map((s) => s.trim()).filter(Boolean), 'default'],
  },
  parallel: {
    type: 'parallel', icon: '⫸', color: '#0891b2', label: { ru: 'Параллельно', en: 'Parallel' },
    description: { ru: 'Копирует вход во все исходящие ветки', en: 'Copies input to all outgoing branches' },
    defaults: () => ({}), params: [], hasIn: true, outputs: () => ['out'],
  },
  merge: {
    type: 'merge', icon: '🔗', color: '#0891b2', label: { ru: 'Слияние', en: 'Merge' },
    description: { ru: 'Ждёт все ветки: голосование или склейка', en: 'Waits for branches: vote or concat' },
    defaults: () => ({ mode: 'vote' }),
    params: [{ key: 'mode', label: { ru: 'Режим', en: 'Mode' }, type: 'select', options: [
      { value: 'vote', label: { ru: 'голосование (большинство)', en: 'vote (majority)' } },
      { value: 'concat', label: { ru: 'склеить', en: 'concatenate' } },
    ] }],
    hasIn: true, outputs: () => ['out'],
  },
  tool: {
    type: 'tool', icon: '🛠️', color: '#ea580c', label: { ru: 'Инструмент', en: 'Tool' },
    description: { ru: 'Функция (API). Подключите к агенту (верхний выход) или вставьте в поток', en: 'A function (API). Attach to an agent (top handle) or use in the flow' },
    defaults: () => ({ tool: 'jira_get_issue', description: '' }),
    params: [
      { key: 'tool', label: { ru: 'Инструмент', en: 'Tool' }, type: 'select', options: 'tools' },
      { key: 'description', label: { ru: 'Описание для агента (по нему агент выбирает инструмент; пусто = стандартное)', en: 'Description for the agent (it picks tools by it; empty = default)' }, type: 'textarea' },
    ],
    hasIn: true, outputs: () => ['out'], attach: true,
  },
  agent: {
    type: 'agent', icon: '🤖', color: '#16a34a', label: { ru: 'Агент', en: 'Agent' },
    description: { ru: 'LLM в цикле: думает, вызывает инструменты, отвечает', en: 'LLM in a loop: thinks, calls tools, answers' },
    defaults: () => ({ name: 'agent', system: '', specialty: '', maxSteps: 6, model: 'large' }),
    params: [
      { key: 'name', label: { ru: 'Имя', en: 'Name' }, type: 'text' },
      P.system,
      { key: 'specialty', label: { ru: 'Специализация', en: 'Specialty' }, type: 'select', options: SPECIALTY_OPTS },
      { key: 'maxSteps', label: { ru: 'Лимит шагов (0 = без лимита)', en: 'Max steps (0 = unlimited)' }, type: 'number', min: 0, max: 30, step: 1 },
      P.model,
    ],
    hasIn: true, outputs: () => ['out'], handoff: true, acceptsAttach: true,
  },
  memory: {
    type: 'memory', icon: '💾', color: '#db2777', label: { ru: 'Память', en: 'Memory' },
    description: { ru: 'Помнит разговор между репликами', en: 'Remembers the conversation across turns' },
    defaults: () => ({ mode: 'buffer', size: 2 }),
    params: [
      { key: 'mode', label: { ru: 'Тип', en: 'Type' }, type: 'select', options: [
        { value: 'buffer', label: { ru: 'буфер последних реплик', en: 'buffer of last messages' } },
        { value: 'summary', label: { ru: 'сводка фактов', en: 'fact summary' } },
      ] },
      { key: 'size', label: { ru: 'Размер буфера', en: 'Buffer size' }, type: 'number', min: 1, max: 12, step: 1 },
    ],
    hasIn: false, outputs: () => [], attach: true,
  },
  retriever: {
    type: 'retriever', icon: '📚', color: '#db2777', label: { ru: 'Поиск по базе (RAG)', en: 'Retriever (RAG)' },
    description: { ru: 'Находит статьи базы знаний и добавляет их в контекст', en: 'Finds KB articles and adds them to the context' },
    defaults: () => ({ k: 1, mode: 'keyword' }),
    params: [
      { key: 'k', label: { ru: 'Сколько статей (top-k)', en: 'How many articles (top-k)' }, type: 'number', min: 1, max: 3, step: 1 },
      { key: 'mode', label: { ru: 'Как искать', en: 'Search mode' }, type: 'select', options: [
        { value: 'keyword', label: { ru: 'по словам (совпадение слов)', en: 'by words (word match)' } },
        { value: 'semantic', label: { ru: 'по смыслу (эмбеддинги)', en: 'by meaning (embeddings)' } },
      ] },
    ],
    hasIn: true, outputs: () => ['out'], attach: true,
  },
  evaluator: {
    type: 'evaluator', icon: '🧐', color: '#ca8a04', label: { ru: 'Оценщик', en: 'Evaluator' },
    description: { ru: 'LLM проверяет черновик; fail → замечания для доработки', en: 'LLM reviews a draft; fail → feedback for revision' },
    defaults: () => ({ criteria: 'greeting,eta', maxRounds: 2, model: 'large' }),
    params: [
      { key: 'criteria', label: { ru: 'Критерии: greeting,key,steps,eta,signature', en: 'Criteria: greeting,key,steps,eta,signature' }, type: 'text' },
      { key: 'maxRounds', label: { ru: 'Макс. раундов', en: 'Max rounds' }, type: 'number', min: 1, max: 5, step: 1 },
      P.model,
    ],
    hasIn: true, outputs: () => ['pass', 'fail'],
  },
  guardrail: {
    type: 'guardrail', icon: '🛡️', color: '#dc2626', label: { ru: 'Guardrail', en: 'Guardrail' },
    description: { ru: 'Фильтр: PII, инъекции, секреты', en: 'Filter: PII, injections, secrets' },
    defaults: () => ({ mode: 'injection' }),
    params: [{ key: 'mode', label: { ru: 'Режим', en: 'Mode' }, type: 'select', options: [
      { value: 'injection', label: { ru: 'блокировать prompt injection', en: 'block prompt injection' } },
      { value: 'pii', label: { ru: 'маскировать PII (телефоны, email)', en: 'mask PII (phones, email)' } },
      { value: 'secret', label: { ru: 'блокировать секреты в ответе', en: 'block secrets in output' } },
    ] }],
    hasIn: true, outputs: () => ['pass', 'block'],
  },
  human: {
    type: 'human', icon: '👤', color: '#ca8a04', label: { ru: 'Человек', en: 'Human' },
    description: { ru: 'Подтверждает рискованные действия агента', en: 'Approves risky agent actions' },
    defaults: () => ({}), params: [], hasIn: false, outputs: () => [], attach: true,
  },
  orchestrator: {
    type: 'orchestrator', icon: '🎼', color: '#2563eb', label: { ru: 'Оркестратор', en: 'Orchestrator' },
    description: { ru: 'Разбивает задачу на подзадачи и раздаёт команде (нижний выход)', en: 'Splits a task and hands subtasks to the team (bottom handle)' },
    defaults: () => ({ model: 'large' }), params: [P.model], hasIn: true, outputs: () => ['out'], team: true,
  },
  supervisor: {
    type: 'supervisor', icon: '🧑‍💼', color: '#2563eb', label: { ru: 'Супервизор', en: 'Supervisor' },
    description: { ru: 'Отдаёт подзадачи профильным агентам и проверяет результат', en: 'Delegates subtasks to specialists and reviews results' },
    defaults: () => ({ model: 'large' }), params: [P.model], hasIn: true, outputs: () => ['out'], team: true,
  },
  blackboard: {
    type: 'blackboard', icon: '📋', color: '#2563eb', label: { ru: 'Общая доска', en: 'Blackboard' },
    description: { ru: 'Собирает записи всех агентов в общий контекст', en: 'Collects all agents\u2019 notes into shared context' },
    defaults: () => ({}), params: [], hasIn: true, outputs: () => ['out'],
  },
  mcp: {
    type: 'mcp', icon: '🔌', color: '#ea580c', label: { ru: 'MCP-сервер', en: 'MCP server' },
    description: { ru: 'Набор инструментов по стандартному протоколу; занимает 1 слот', en: 'A tool set over a standard protocol; takes 1 slot' },
    defaults: () => ({ server: 'jira' }),
    params: [{ key: 'server', label: { ru: 'Сервер', en: 'Server' }, type: 'select', options: 'servers' }],
    hasIn: false, outputs: () => [], attach: true,
  },
};

export const ALL_NODE_TYPES = Object.keys(CATALOG) as NodeType[];
