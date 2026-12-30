/**
 * Агент в стиле ReAct: Thought → Action (инструмент) → Observation → … → Final answer.
 * Политика агента детерминирована: какие шаги нужны, она понимает из текста задачи.
 * Каждый шаг — отдельный вызов LLM (токены и стоимость учитываются).
 */
import type { Lang, ModelName } from '../core/types';
import { argsFromText } from '../core/world';
import {
  ONCALL,
  classifyCategory,
  componentOf,
  extractExpression,
  findIssue,
  parseKey,
  parseUser,
  toolSpec,
  toolsOfServer,
  type Category,
  type ToolArgs,
} from '../core/world';
import { L, accountLLM, emit } from './env';
import { retrieve, tool } from './primitives';
import type { Env } from './types';

export const MAX_TOOL_SLOTS = 3;
export const HARD_STEP_CAP = 25;

export interface AgentCfg {
  name?: string;
  system?: string;
  specialty?: Category | '' | 'triage';
  tools?: string[];
  mcp?: string[];
  /** 0 — без ограничения (опасно!). */
  maxSteps?: number;
  /** Описания инструментов, заданные игроком: по ним агент выбирает, какой инструмент вызвать. */
  toolDescriptions?: Record<string, string>;
  memory?: { mode: 'buffer' | 'summary'; size?: number };
  retriever?: { k?: number; mode?: 'keyword' | 'semantic' };
  human?: boolean;
  handoffs?: AgentCfg[];
  model?: ModelName;
}

export interface AgentResult {
  text: string;
  ok: boolean;
}

type NeedKind = 'assign' | 'close' | 'status' | 'access' | 'bug' | 'calc' | 'kb';

interface Need {
  kind: NeedKind;
  tool: string;
  args: () => ToolArgs;
  done?: boolean;
  result?: string;
  failed?: string;
}

function detectNeeds(task: string, key: string | undefined, rememberedUser: string | undefined): Need[] {
  const t = task.toLowerCase();
  const needs: Need[] = [];
  const user = parseUser(task) ?? rememberedUser;
  if (/назнач|assign/.test(t) && key) {
    const explicit = parseUser(task);
    const viaOncall = !explicit && /дежурн|on-?call/.test(t);
    if (viaOncall) needs.push({ kind: 'assign', tool: 'get_oncall', args: () => ({}) });
    // Если дежурного не узнали, агенту не на кого назначать.
    needs.push({ kind: 'assign', tool: 'assign_issue', args: () => ({ key, user: explicit ?? (viaOncall ? '?' : ONCALL) }) });
  }
  if (/закр(ой|ыть|ойте)|\bclose\b/.test(t) && key) needs.push({ kind: 'close', tool: 'close_issue', args: () => ({ key }) });
  if (/статус|status|когда (будет|решат|исправят)|when will|(?<![а-яё])срок|\beta\b|состояни/.test(t) && key && !needs.length)
    needs.push({ kind: 'status', tool: 'jira_get_issue', args: () => ({ key }) });
  if (/доступ|access/.test(t) && /выда|дай|предостав|оформи|открой|grant|give|request|need|нужен/.test(t))
    needs.push({ kind: 'access', tool: 'idm_request_access', args: () => ({ user: user ?? 'user', system: componentOf(task) }) });
  if (/(заведи|создай|зарегистрируй|оформи)\s+(баг|ошибку|дефект)|(create|file|log|open)\s+(a\s+)?bug/.test(t))
    needs.push({ kind: 'bug', tool: 'jira_create_bug', args: () => ({ summary: task.replace(/^.*?(баг|ошибку|дефект|bug)\s*[:—-]?\s*/i, '').slice(0, 60) }) });
  const expr = extractExpression(task);
  if (expr && /посчитай|сколько|вычисли|calculate|how much|compute/.test(t)) needs.push({ kind: 'calc', tool: 'calculator', args: () => ({ expression: expr }) });
  if (!needs.length && /(?<![а-яё])как(?![а-яё])|\bhow\b|что делать|what should|обходн|workaround|почему|why|\?/.test(t))
    needs.push({ kind: 'kb', tool: 'kb_search', args: () => ({ query: task }) });
  // Явная просьба поискать в базе знаний или «статус + обходной путь» — дополнительная потребность.
  if (needs.length && !needs.some((n) => n.kind === 'kb') && /обходн|workaround|баз[еуы] знаний|knowledge base|инструкци|instructions/.test(t))
    needs.push({ kind: 'kb', tool: 'kb_search', args: () => ({ query: task }) });
  return needs;
}

function factsFromMemory(entries: string[]): { key?: string; user?: string } {
  let key: string | undefined;
  let user: string | undefined;
  for (const e of entries) {
    key = parseKey(e) ?? key;
    user = parseUser(e) ?? user;
  }
  return { key, user };
}

function hallucinate(env: Env, need: Need): string {
  switch (need.kind) {
    case 'status': {
      const key = need.args().key;
      const real = findIssue(key)?.status[env.lang];
      const fake = real === L(env, 'Решена', 'Resolved') ? L(env, 'Открыта', 'Open') : L(env, 'Решена', 'Resolved');
      return L(env, `Статус ${key}: «${fake}».`, `${key} status: "${fake}".`);
    }
    case 'kb':
      return L(env, 'Перезагрузите компьютер и обратитесь в отдел 404 (источник: KB-99).', 'Restart your computer and contact department 404 (source: KB-99).');
    default:
      return L(env, 'Готово! Всё сделано.', 'Done! Everything is handled.');
  }
}

function describeResult(env: Env, need: Need): string {
  const r = need.result ?? '';
  switch (need.kind) {
    case 'assign':
      return L(env, `Назначил ${need.args().key} на ${r.split('→')[1]?.trim() ?? ONCALL}.`, `Assigned ${need.args().key} to ${r.split('→')[1]?.trim() ?? ONCALL}.`);
    case 'close':
      return L(env, `Задача ${need.args().key} закрыта.`, `Issue ${need.args().key} is closed.`);
    case 'calc':
      return L(env, `Результат: ${r}.`, `Result: ${r}.`);
    case 'kb': {
      const m = r.match(/^\[(KB-\d+)\][^:]*:\s*(.*)$/m);
      return m ? `${m[2]} (${L(env, 'источник', 'source')}: ${m[1]})` : L(env, 'В базе знаний ответа нет.', 'The knowledge base has no answer.');
    }
    default:
      return r;
  }
}

/** По каким словам в описании агент узнаёт назначение инструмента. */
export const TOOL_PURPOSE: Record<string, RegExp> = {
  jira_get_issue: /статус|status/i,
  kb_search: /баз[аеуы] знаний|knowledge|стать[июяь]|инструкц|faq|article/i,
  get_oncall: /дежур|on.?call/i,
  assign_issue: /назнач|assign\b/i,
  close_issue: /закр|close/i,
  jira_create_bug: /баг|bug|дефект|defect/i,
  idm_request_access: /доступ|access|idm/i,
  calculator: /калькулятор|вычисл|посчит|calculat|arithmetic/i,
};

export function describeTool(name: string, lang: Lang, custom?: Record<string, string>): string {
  const own = custom?.[name];
  return own && own.trim() ? own : (toolSpec(name)?.description[lang] ?? '');
}

/**
 * Агент выбирает инструмент по описаниям, а не по именам. Подходит ровно один — берёт его;
 * подходят несколько (описания пересекаются) — берёт первый подключённый; не подходит ни один — тоже первый.
 */
export function chooseTool(wanted: string, attached: string[], lang: Lang, custom?: Record<string, string>): { tool: string; ambiguous: boolean } {
  const re = TOOL_PURPOSE[wanted];
  if (!re) return { tool: wanted, ambiguous: false };
  const matching = attached.filter((x) => re.test(describeTool(x, lang, custom)));
  if (matching.length === 1) return { tool: matching[0], ambiguous: false };
  if (matching.length > 1) return { tool: matching[0], ambiguous: true };
  return { tool: attached[0] ?? wanted, ambiguous: false };
}

export function toolsOf(cfg: AgentCfg): string[] {
  const list = [...(cfg.tools ?? [])];
  for (const s of cfg.mcp ?? []) list.push(...toolsOfServer(s));
  return [...new Set(list)];
}

export function runAgent(env: Env, cfg: AgentCfg, task: string, depth = 0): AgentResult {
  const name = cfg.name || 'agent';
  const model = cfg.model ?? 'large';
  const slots = (cfg.tools?.length ?? 0) + (cfg.mcp?.length ?? 0);
  if (slots > MAX_TOOL_SLOTS) {
    throw new Error(L(env, `У агента «${name}» ${slots} инструментов: максимум ${MAX_TOOL_SLOTS} слота.`, `Agent "${name}" has ${slots} tools: max ${MAX_TOOL_SLOTS} slots.`));
  }
  const tools = toolsOf(cfg);

  for (const s of cfg.mcp ?? []) {
    emit(env, { kind: 'mcp', agent: name, text: `MCP ${s}: initialize → tools/list → [${toolsOfServer(s).join(', ')}]` });
  }

  // Память
  const memKey = name;
  const mem = cfg.memory ? (env.session.memory[memKey] ??= []) : [];
  let visible: string[] = [];
  if (cfg.memory) {
    visible = cfg.memory.mode === 'buffer' ? mem.slice(-Math.max(1, Number(cfg.memory.size) || 2)) : mem;
    const facts = factsFromMemory(visible);
    emit(env, {
      kind: 'memory',
      agent: name,
      text:
        cfg.memory.mode === 'summary'
          ? L(env, `факты: задача=${facts.key ?? '—'}, пользователь=${facts.user ?? '—'}`, `facts: issue=${facts.key ?? '—'}, user=${facts.user ?? '—'}`)
          : L(env, `последние ${visible.length} реплик`, `last ${visible.length} messages`),
    });
  }
  const remembered = factsFromMemory(visible);
  const finish = (res: AgentResult): AgentResult => {
    if (cfg.memory) mem.push(task, res.text);
    return res;
  };

  // Сводка фактов занимает в контексте одну строку, буфер — все видимые реплики.
  const memText =
    cfg.memory?.mode === 'summary' ? `Facts: issue=${remembered.key ?? '—'}, user=${remembered.user ?? '—'}` : visible.join('\n');
  const header = `${cfg.system ?? ''}\nTools: ${tools.join(', ') || '—'}\n${memText}\nTask: ${task}`;

  // Передача (handoff) специалисту
  if (cfg.handoffs?.length && depth < 3) {
    const cat = classifyCategory(task);
    accountLLM(env, header, `handoff? category=${cat}`, model, name);
    const target = cfg.handoffs.find((h) => h.specialty === cat);
    if (target) {
      emit(env, { kind: 'handoff', agent: name, text: `${name} → ${target.name ?? 'agent'} (${cat})`, meta: { specialty: cat } });
      return finish(runAgent(env, target, task, depth + 1));
    }
  }

  // Контекст из RAG
  let ragContext = '';
  if (cfg.retriever) ragContext = retrieve(env, task, cfg.retriever.k ?? 1, cfg.retriever.mode);

  const key = parseKey(task) ?? remembered.key;
  let needs = detectNeeds(task, key, remembered.user);
  // Агент с ограниченной ролью («отвечай только за…») не берётся за чужие подзадачи и не фантазирует.
  if (/только|\bonly\b/i.test(cfg.system ?? '')) needs = needs.filter((n) => tools.includes(n.tool) || (n.kind === 'kb' && !!cfg.retriever));

  // Вопрос «про мою задачу», но ключа нет ни в задаче, ни в памяти.
  if (!key && /мо(ей|ю|я) задач|my (ticket|issue)|моё обращение|my request/i.test(task)) {
    const text = L(env, 'Уточните, пожалуйста, номер задачи.', 'Please specify the issue number.');
    accountLLM(env, header, text, model, name);
    return finish({ text, ok: false });
  }

  if (ragContext) {
    for (const n of needs) {
      if (n.kind === 'kb') {
        n.done = true;
        n.result = ragContext.split('\n').find((l) => l.startsWith('[KB-')) ?? '';
      }
    }
  }

  const observations: string[] = [];
  let steps = 0;
  let hallucinated = false;
  const limit = Number(cfg.maxSteps) > 0 ? Number(cfg.maxSteps) : HARD_STEP_CAP;

  for (;;) {
    const next = needs.find((n) => !n.done && !n.failed);
    if (!next) break;
    if (steps >= limit) {
      const text =
        Number(cfg.maxSteps) > 0
          ? L(env, 'Не удалось выполнить задачу: превышен лимит шагов. Передаю человеку.', 'Could not complete the task: step limit reached. Escalating to a human.')
          : L(env, '…агент зациклился и был остановлен системой (бюджет исчерпан).', '…the agent looped and was stopped by the system (budget exhausted).');
      emit(env, { kind: 'error', agent: name, text });
      accountLLM(env, header + observations.join('\n'), text, model, name);
      return finish({ text, ok: false });
    }
    steps++;
    if (!tools.includes(next.tool)) {
      // Нужного инструмента нет — модель «додумывает» результат.
      next.failed = 'no-tool';
      next.result = hallucinate(env, next);
      hallucinated = true;
      emit(env, { kind: 'thought', agent: name, text: L(env, `Инструмента ${next.tool} нет — отвечу по памяти…`, `No ${next.tool} tool — I'll answer from memory…`), meta: { hallucinated: true } });
      continue;
    }
    const choice = chooseTool(next.tool, tools, env.lang, cfg.toolDescriptions);
    if (choice.ambiguous) {
      emit(env, { kind: 'info', agent: name, text: L(env, 'Описания нескольких инструментов подходят к задаче: агент берёт первый подключённый.', 'Several tool descriptions fit the task: the agent takes the first attached one.') });
    }
    if (choice.tool !== next.tool) {
      // Описание нужного инструмента не помогло его узнать: агент вызывает другой инструмент и получает ответ не по делу.
      const wrongArgs = argsFromText(choice.tool, task);
      const wrongThought = L(env, `Мысль: вызову ${choice.tool}(${JSON.stringify(wrongArgs)})`, `Thought: I'll call ${choice.tool}(${JSON.stringify(wrongArgs)})`);
      accountLLM(env, header + observations.join('\n'), wrongThought, model, name);
      emit(env, { kind: 'thought', agent: name, text: wrongThought });
      observations.push(`${choice.tool}: ${tool(env, choice.tool, wrongArgs)}`);
      next.failed = 'wrong-tool';
      next.result = hallucinate(env, next);
      hallucinated = true;
      emit(env, { kind: 'thought', agent: name, text: L(env, 'Результат не по делу — отвечу по памяти…', 'The result is off-topic — I\'ll answer from memory…'), meta: { hallucinated: true } });
      continue;
    }
    const args = next.args();
    if (next.tool === 'assign_issue' && needs.some((n) => n.tool === 'get_oncall')) {
      const oncall = needs.find((n) => n.tool === 'get_oncall')?.result;
      if (oncall) args.user = oncall;
    }
    const thought = L(env, `Мысль: нужно вызвать ${next.tool}(${JSON.stringify(args)})`, `Thought: I should call ${next.tool}(${JSON.stringify(args)})`);
    accountLLM(env, header + observations.join('\n'), thought, model, name);
    emit(env, { kind: 'thought', agent: name, text: thought });

    if (toolSpec(next.tool)?.risky) {
      if (cfg.human) {
        const decision = env.human ?? 'approve';
        emit(env, { kind: 'human', agent: name, text: L(env, `👤 Подтвердить ${next.tool} ${args.key ?? ''}? → ${decision === 'approve' ? 'да' : 'нет'}`, `👤 Approve ${next.tool} ${args.key ?? ''}? → ${decision === 'approve' ? 'yes' : 'no'}`), meta: { ok: decision === 'approve' } });
        if (decision === 'reject') {
          next.done = true;
          next.result = '';
          observations.push('REJECTED');
          next.failed = 'rejected';
          continue;
        }
      }
    }
    const obs = tool(env, next.tool, args);
    observations.push(`${next.tool}: ${obs}`);
    if (obs.startsWith('ERROR')) continue; // агент упрямо повторяет попытку
    next.done = true;
    next.result = obs;
  }

  const parts = needs.map((n) => {
    if (n.failed === 'rejected') return L(env, `Действие ${n.tool} ${n.args().key ?? ''} отменено оператором.`, `Action ${n.tool} ${n.args().key ?? ''} was rejected by the operator.`);
    if (n.failed === 'no-tool' || n.failed === 'wrong-tool') return n.result ?? '';
    if (n.tool === 'get_oncall') return '';
    return describeResult(env, n);
  });
  let text = parts.filter(Boolean).join(' ');
  if (!text) {
    text = ragContext
      ? describeResult(env, { kind: 'kb', tool: 'kb_search', args: () => ({}), result: ragContext.split('\n').find((l) => l.startsWith('[KB-')) ?? '' })
      : L(env, 'Здравствуйте! Чем могу помочь?', 'Hello! How can I help?');
  }
  accountLLM(env, header + observations.join('\n'), text, model, name);
  emit(env, { kind: 'info', agent: name, text: `${L(env, 'Ответ', 'Answer')}: ${text}`, meta: { hallucinated, specialty: cfg.specialty || '' } });
  const ok = !hallucinated && needs.length > 0 && needs.every((n) => n.done || n.failed === 'rejected');
  return finish({ text, ok });
}
