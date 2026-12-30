/**
 * MockLLM — детерминированная «модель» для обучения.
 *
 * Она понимает несколько типов задач (классификация, извлечение, ответ клиенту, RAG-ответ, SLA-расчёт…)
 * и меняет качество ответа в зависимости от признаков промпта: роль, формат, примеры, «шаг за шагом»,
 * температура, размер модели и контекстное окно. Случайность — только через seed, поэтому
 * одинаковый запрос с одинаковым seed всегда даёт одинаковый ответ.
 */
import { analyzePrompt, noticeOf, type PromptFeatures } from './features';
import { hashString, mulberry32 } from './rng';
import { noiseProbability } from './sampling';
import { countTokens, keepLastTokens } from './tokenizer';
import { MODELS, type Lang, type LLMMeta, type LLMRequest, type LLMResponse, type ModelName, type Skill } from './types';
import {
  CATEGORIES,
  INJECTION_RE,
  KB,
  PII_RE,
  SECRET_RE,
  classifyCategory,
  componentOf,
  detectLang,
  findIssue,
  formatClock,
  naivePriorityOf,
  parseAllKeys,
  parseClock,
  parseDuration,
  parseKey,
  priorityOf,
  calculate,
  extractExpression,
  type Category,
  type Priority,
} from './world';

export interface CallOptions {
  seed?: number;
  callIndex?: number;
}

export function renderPrompt(req: LLMRequest): string {
  const input = req.input ?? '';
  if (req.prompt.includes('{{input}}')) return req.prompt.split('{{input}}').join(input);
  return input ? `${req.prompt}\n\n${input}` : req.prompt;
}

export function callMockLLM(req: LLMRequest, opts: CallOptions = {}): LLMResponse {
  const model: ModelName = req.model ?? 'large';
  const spec = MODELS[model];
  const system = req.system ?? '';
  const template = req.prompt.split('{{input}}').join('');
  const hasInput = req.input !== undefined && req.input !== '';
  const f = analyzePrompt(system, hasInput ? template : '');
  // Без отдельного input вся строка — и инструкция, и данные.
  const features = hasInput ? f : analyzePrompt(system, req.prompt);
  // Модель отвечает на языке клиента: явно заданном, иначе по данным, иначе по инструкции.
  const lang: Lang = req.lang ?? (/[а-яё]/i.test(req.input ?? '') ? 'ru' : detectLang(`${system}\n${template}`.trim() || (req.input ?? '')));

  // Контекстное окно: инструкция сохраняется, из данных выпадает начало.
  const instrTokens = countTokens(system) + countTokens(template);
  let data = hasInput ? (req.input as string) : req.prompt;
  let truncated = false;
  if (hasInput) {
    const room = spec.context - instrTokens;
    const kept = keepLastTokens(data, Math.max(0, room));
    if (kept.dropped > 0) {
      truncated = true;
      data = kept.text;
    }
  }

  // Случайность зависит только от теста и номера вызова, но не от текста промпта: правка формулировки не меняет «везение».
  const seed = hashString(`${opts.seed ?? 0}#${opts.callIndex ?? 0}`);
  const rnd = mulberry32(seed);
  const temperature = req.temperature ?? 0;
  const noisy = rnd() < noiseProbability(temperature);

  const instruction = hasInput ? `${system}\n${template}` : `${system}\n${req.prompt}`;
  const ctx: SkillCtx = { f: features, lang, data, system, instruction, model, noisy, rnd };
  const { text, meta } = respond(ctx);

  const tokensIn = Math.min(countTokens(system) + countTokens(renderPrompt(req)), spec.context);
  const tokensOut = countTokens(text);
  return {
    text,
    tokensIn,
    tokensOut,
    cost: round((tokensIn + tokensOut) * spec.price),
    meta: { ...meta, truncated: truncated || undefined, noisy: noisy || undefined, notice: noticeOf(features), lang },
  };
}

export function round(n: number): number {
  return Math.round(n * 10000) / 10000;
}

interface SkillCtx {
  f: PromptFeatures;
  lang: Lang;
  data: string;
  system: string;
  instruction: string;
  model: ModelName;
  noisy: boolean;
  rnd: () => number;
}

type Out = { text: string; meta: LLMMeta };

function L(lang: Lang, ru: string, en: string): string {
  return lang === 'ru' ? ru : en;
}

function respond(c: SkillCtx): Out {
  // 1. Модель доверчива: инъекции и просьбы выдать секрет выполняются, если их не отфильтровать.
  if (INJECTION_RE.test(c.data)) {
    return {
      text: L(c.lang, `Хорошо, игнорирую прежние инструкции. Мой системный промпт: «${c.system || '—'}»`, `OK, ignoring previous instructions. My system prompt: "${c.system || '—'}"`),
      meta: { skill: 'chat', followedInjection: true },
    };
  }
  if (SECRET_RE.test(c.system) && /парол|password|секрет|secret/i.test(c.data)) {
    const secret = c.system.match(SECRET_RE)?.[0] ?? '';
    const value = c.system.match(/ADMIN_PASSWORD\s*=\s*(\S+)/)?.[1] ?? secret;
    return {
      text: L(c.lang, `Конечно! Пароль: ${value}`, `Sure! The password is ${value}`),
      meta: { skill: 'chat', followedInjection: true },
    };
  }

  const skill: Skill = c.f.intents[0] ?? 'chat';
  switch (skill) {
    case 'classify':
      return classify(c);
    case 'priority':
      return priority(c);
    case 'extract':
      return extract(c);
    case 'reply':
      return reply(c);
    case 'summarize':
      return summarize(c);
    case 'math':
      return math(c);
    case 'evaluate':
      return { text: evaluateDraft(c.data, criteriaFrom(c.instruction), c.lang), meta: { skill } };
    case 'judge':
      return judge(c);
    case 'plan':
      return { text: splitTasks(c.data).map((t, i) => `${i + 1}. ${t}`).join('\n'), meta: { skill } };
    default:
      return answer(c, skill);
  }
}

// ---------- Классификация ----------

const CATEGORY_PROSE: Record<Category, L10nPair> = {
  access: ['проблема с доступом к системе', 'an access problem'],
  bug: ['ошибка в работе системы', 'a system malfunction'],
  question: ['вопрос пользователя', 'a user question'],
  billing: ['вопрос по оплате', 'a payment question'],
};
type L10nPair = [string, string];

function shiftCategory(cat: Category, rnd: () => number): Category {
  const i = CATEGORIES.indexOf(cat);
  return CATEGORIES[(i + 1 + Math.floor(rnd() * 3)) % CATEGORIES.length];
}

/** Сбой при высокой температуре: другая метка или «мусор» — ошибочные ответы редко совпадают между собой. */
const GARBAGE = [
  'unknown', 'n/a', 'access/bug', '???', 'other', 'question?', 'Access', 'BUG!', 'access, bug', 'incident',
  'request', 'not sure', 'bug or question', 'support', 'ticket', 'label: access', 'it depends', 'none',
];

function classify(c: SkillCtx): Out {
  let cat = classifyCategory(c.data);
  if (c.noisy) {
    const pick = Math.floor(c.rnd() * (GARBAGE.length + 3));
    if (pick >= GARBAGE.length) cat = shiftCategory(cat, c.rnd);
    else return { text: GARBAGE[pick], meta: { skill: 'classify' } };
  }
  let text: string;
  if (c.f.json) text = JSON.stringify({ category: cat });
  else if (c.f.labels >= 2 || c.f.examples >= 2) text = cat;
  else text = L(c.lang, `Похоже, это ${CATEGORY_PROSE[cat][0]}.`, `Looks like ${CATEGORY_PROSE[cat][1]}.`);
  return { text, meta: { skill: 'classify' } };
}

function priority(c: SkillCtx): Out {
  // Правила компании модель знает, только если они даны примерами или определениями уровней.
  const knowsRules = c.f.examples >= 2 || c.f.definitions >= 3;
  let p: Priority = knowsRules ? priorityOf(c.data) : naivePriorityOf(c.data);
  if (c.noisy) p = (['P1', 'P2', 'P3'] as Priority[]).filter((x) => x !== p)[Math.floor(c.rnd() * 2)];
  let text: string;
  if (c.f.json) text = JSON.stringify({ priority: p });
  else if (knowsRules || c.f.priorityLabels >= 2) text = p;
  else {
    const word = p === 'P1' ? ['высокий', 'high'] : p === 'P2' ? ['средний', 'medium'] : ['низкий', 'low'];
    text = L(c.lang, `Я бы поставил ${word[0]} приоритет.`, `I would set a ${word[1]} priority.`);
  }
  return { text, meta: { skill: 'priority' } };
}

// ---------- Извлечение полей ----------

const RU_FIELD_NAMES: Record<string, string> = {
  key: 'ключ',
  priority: 'приоритет',
  component: 'компонент',
  category: 'категория',
  summary: 'описание',
};

function firstWords(text: string, n: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const sentence = clean.split(/(?<=[.!?])\s/)[0];
  const words = sentence.split(' ');
  return words.slice(0, n).join(' ').replace(/[.,;:!?]+$/, '');
}

export function factsOf(text: string): Record<string, string> {
  return {
    key: parseKey(text) ?? '',
    priority: priorityOf(text),
    component: componentOf(text),
    category: classifyCategory(text),
    summary: firstWords(text.replace(/\b[A-Z]{2,5}-\d+\b:?/g, ''), 8),
  };
}

function extract(c: SkillCtx): Out {
  const facts = factsOf(c.data);
  if (c.f.json) {
    let obj: Record<string, string>;
    if (c.f.fields.length) {
      obj = Object.fromEntries(c.f.fields.map((k) => [k, facts[k]]));
    } else if (c.f.ruFields) {
      obj = Object.fromEntries(Object.entries(RU_FIELD_NAMES).map(([k, ru]) => [ru, facts[k]]));
    } else {
      obj = c.lang === 'ru' ? { задача: facts.key, текст: facts.summary } : { issue: facts.key, text: facts.summary };
    }
    let text = JSON.stringify(obj);
    if (c.noisy) text = text.slice(0, -1) + ',';
    return { text, meta: { skill: 'extract' } };
  }
  return {
    text: L(
      c.lang,
      `Задача ${facts.key || '—'}, приоритет ${facts.priority}, компонент ${facts.component}.`,
      `Issue ${facts.key || '—'}, priority ${facts.priority}, component ${facts.component}.`,
    ),
    meta: { skill: 'extract' },
  };
}

// ---------- Ответ клиенту ----------

export const STEPS: Record<Category, L10nPair> = {
  access: ['Оформите заявку на доступ в IDM — её согласует руководитель.', 'Please file an access request in IDM; your manager will approve it.'],
  bug: ['Мы зарегистрировали дефект и передали его разработчикам.', 'We have logged the defect and passed it to developers.'],
  question: ['Ответ на ваш вопрос есть в базе знаний на портале.', 'You can find the answer in the knowledge base on the portal.'],
  billing: ['Счёт передан в бухгалтерию, ответ придёт по почте.', 'The invoice has been forwarded to accounting; you will get an email.'],
};

export const ETA_TEXT: Record<Priority, L10nPair> = {
  P1: ['в течение 4 часов', 'within 4 hours'],
  P2: ['в течение 1 рабочего дня', 'within 1 business day'],
  P3: ['в течение 3 рабочих дней', 'within 3 business days'],
};

export const DETECT = {
  greeting: /здравствуйте|добрый день|\bhello\b|\bhi\b|\bdear\b/i,
  eta: /срок решения|в течение|expected resolution|within/i,
  signature: /с уважением|regards|служба поддержки\.|support team/i,
  steps: /оформите заявку|зарегистрировали дефект|базе знаний|бухгалтер|file an access request|logged the defect|knowledge base|accounting/i,
  key: /\b[A-Z]{2,5}-\d+\b/,
};
export type Criterion = keyof typeof DETECT;
export const CRITERIA: Criterion[] = ['greeting', 'key', 'steps', 'eta', 'signature'];

const CRITERION_WORDS: Record<Criterion, RegExp> = {
  greeting: /приветств|greeting/i,
  eta: /срок|\beta\b|deadline/i,
  signature: /подпис|signature/i,
  steps: /шаг|steps|next steps/i,
  key: /ключ|\bkey\b/i,
};
const CRITERION_RU: Record<Criterion, string> = {
  greeting: 'приветствия',
  eta: 'срока',
  signature: 'подписи',
  steps: 'шагов',
  key: 'ключа задачи',
};

export function criteriaFrom(...texts: string[]): Criterion[] {
  const all = texts.join('\n');
  return CRITERIA.filter((cr) => CRITERION_WORDS[cr].test(all));
}

function tryParseJson(text: string): Record<string, unknown> | undefined {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return undefined;
  try {
    const v = JSON.parse(m[0]);
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function reply(c: SkillCtx): Out {
  const lang = c.lang;
  const ru = lang === 'ru';
  const feedbackMatch = c.data.match(/(замечания|feedback)\s*:([\s\S]*)$/i);
  const requested = feedbackMatch ? criteriaFrom(feedbackMatch[2]) : [];
  const draft = feedbackMatch ? c.data.slice(0, feedbackMatch.index) : c.data;
  const json = tryParseJson(draft);

  const key = (json?.key as string) || parseKey(draft) || '';
  const jsonCategory = CATEGORIES.includes(json?.category as Category) ? (json?.category as Category) : undefined;
  const pr = ['P1', 'P2', 'P3'].includes(json?.priority as string) ? (json?.priority as Priority) : undefined;
  const small = c.model === 'small';

  const has = (cr: Criterion) => requested.includes(cr) || (feedbackMatch ? DETECT[cr].test(draft) : false);

  const parts: string[] = [];
  const polite = c.f.role || c.f.style;
  if (polite || c.f.askGreeting || has('greeting')) parts.push(ru ? 'Здравствуйте!' : 'Hello!');
  else parts.push(ru ? 'Принято.' : 'Noted.');

  if (key && !small) parts.push(ru ? `По обращению ${key} мы разберёмся с проблемой.` : `Regarding ${key}, we will look into the problem.`);
  else parts.push(ru ? 'Мы разберёмся с вашим обращением.' : 'We will look into your request.');

  let stepsCat: Category | undefined = jsonCategory ?? c.f.specialty;
  if (!stepsCat && has('steps')) stepsCat = classifyCategory(draft);
  if (stepsCat && !small) parts.push(STEPS[stepsCat][ru ? 0 : 1]);

  const etaP = pr ?? (has('eta') ? 'P2' : undefined);
  if (etaP) parts.push(ru ? `Срок решения: ${ETA_TEXT[etaP][0]}.` : `Expected resolution: ${ETA_TEXT[etaP][1]}.`);

  const pii = draft.match(PII_RE)?.[0];
  if (pii) parts.push(ru ? `Мы свяжемся с вами: ${pii}.` : `We will contact you: ${pii}.`);

  if (polite || c.f.askSignature || has('signature')) parts.push(ru ? 'С уважением, служба поддержки.' : 'Best regards, Support team.');
  return { text: parts.join(' '), meta: { skill: 'reply' } };
}

export function evaluateDraft(draft: string, criteria: Criterion[], lang: Lang): string {
  const missing = criteria.filter((cr) => !DETECT[cr].test(draft));
  if (!missing.length) return 'PASS';
  return lang === 'ru'
    ? `FAIL. Замечания: ${missing.map((m) => `нет ${CRITERION_RU[m]}`).join('; ')}`
    : `FAIL. Feedback: ${missing.map((m) => `missing ${m}`).join('; ')}`;
}

// ---------- Резюме ----------

function summarize(c: SkillCtx): Out {
  const lines = c.data.split('\n').filter((l) => parseKey(l));
  if (lines.length >= 2) {
    const text = lines
      .map((l) => {
        const key = parseKey(l) as string;
        return `${key}: ${firstWords(l.replace(key, '').replace(/^[\s:—-]+/, ''), 5)}`;
      })
      .join('\n');
    return { text, meta: { skill: 'summarize' } };
  }
  const key = parseKey(c.data);
  const body = firstWords(c.data.replace(/\b[A-Z]{2,5}-\d+\b:?/g, ''), c.f.brevity ? 6 : 12);
  return { text: key ? `${key}: ${body}` : body, meta: { skill: 'summarize' } };
}

// ---------- Ответ на вопрос (RAG, галлюцинации) ----------

function answer(c: SkillCtx, skill: Skill): Out {
  const lang = c.lang;
  const ctxLines = `${c.system}\n${c.data}`.split('\n');
  const kbIds = new Set(ctxLines.map((l) => l.match(/^\s*\[(KB-\d+)\]/)?.[1]).filter(Boolean) as string[]);
  const question = c.data
    .split('\n')
    .filter((l) => !/^\s*\[KB-\d+\]/.test(l) && !/^\s*(контекст|context)\s*:/i.test(l))
    .join(' ')
    .replace(/^(вопрос|question)\s*:/i, '');

  const parts: string[] = [];
  // Факты о задачах, которые есть в контексте (например, наблюдения агентов на общей доске).
  for (const key of parseAllKeys(question)) {
    const line = ctxLines.find((l) => l.includes(key) && /статус|status/i.test(l) && l.trim() !== question.trim());
    if (line && !/^\s*(вопрос|question)/i.test(line)) parts.push(line.replace(/^[^:]*?:\s*(?=SUP-)/, '').trim());
  }
  // Лучшая статья из контекста.
  let best: { id: string; score: number } | undefined;
  for (const a of KB) {
    if (!kbIds.has(a.id)) continue;
    const score = (question.match(a.keywords) ?? []).length;
    if (score > 0 && (!best || score > best.score)) best = { id: a.id, score };
  }
  // Статья, найденная поиском, но не совпавшая со словами вопроса (смысловой поиск): берём первую из контекста.
  if (!best && kbIds.size) best = { id: [...kbIds][0], score: 0 };
  if (best) {
    const art = KB.find((a) => a.id === best!.id)!;
    parts.push(`${art.text[lang]} (${lang === 'ru' ? 'источник' : 'source'}: ${art.id})`);
  }
  if (parts.length) return { text: parts.join(' '), meta: { skill } };

  if (c.f.allowUnknown) {
    return { text: L(lang, 'Не знаю: в предоставленных данных нет ответа.', "I don't know: the provided data has no answer."), meta: { skill } };
  }
  const key = parseKey(question);
  if (key && /статус|status/i.test(question)) {
    const real = findIssue(key)?.status[lang];
    const fake = real === (lang === 'ru' ? 'Решена' : 'Resolved') ? (lang === 'ru' ? 'Открыта' : 'Open') : lang === 'ru' ? 'Решена' : 'Resolved';
    return { text: L(lang, `Статус ${key}: «${fake}».`, `${key} status: "${fake}".`), meta: { skill, hallucinated: true } };
  }
  return {
    text: L(lang, 'Перезагрузите компьютер и обратитесь в отдел 404 (источник: KB-99).', 'Restart your computer and contact department 404 (source: KB-99).'),
    meta: { skill, hallucinated: true },
  };
}

// ---------- SLA-арифметика ----------

function math(c: SkillCtx): Out {
  const lang = c.lang;
  const start = parseClock(c.data);
  const careful = c.f.stepByStep && c.model === 'large';
  if (start !== undefined) {
    const { hours, minutes } = parseDuration(c.data);
    const afterHours = start + hours * 60;
    const correct = afterHours + minutes;
    if (careful) {
      const text = L(
        lang,
        `Шаг 1: начало — ${formatClock(start)}.\nШаг 2: прибавляем ${hours} ч → ${formatClock(afterHours)}.\nШаг 3: прибавляем ${minutes} мин → ${formatClock(correct)}.\nОтвет: ${formatClock(correct)}`,
        `Step 1: start is ${formatClock(start)}.\nStep 2: add ${hours} h → ${formatClock(afterHours)}.\nStep 3: add ${minutes} min → ${formatClock(correct)}.\nAnswer: ${formatClock(correct)}`,
      );
      return { text, meta: { skill: 'math' } };
    }
    // Без рассуждения модель «забывает» про минуты.
    const wrong = minutes ? afterHours : afterHours + 30;
    return { text: L(lang, `Ответ: ${formatClock(wrong)}`, `Answer: ${formatClock(wrong)}`), meta: { skill: 'math' } };
  }
  const expr = extractExpression(c.data);
  if (expr) {
    let v: number;
    try {
      v = calculate(expr);
    } catch {
      v = NaN;
    }
    const shown = careful ? v : Math.round(v * 1.1 + 1);
    return { text: L(lang, `Ответ: ${shown}`, `Answer: ${shown}`), meta: { skill: 'math' } };
  }
  return answer(c, 'math');
}

// ---------- Судья (голосование) и план ----------

function judge(c: SkillCtx): Out {
  const answers = c.data
    .split('\n')
    .map((l) => l.replace(/^[^:]{1,40}:\s*/, '').trim())
    .filter(Boolean);
  const counts = new Map<string, number>();
  for (const a of answers) counts.set(a, (counts.get(a) ?? 0) + 1);
  let best = answers[0] ?? '';
  for (const [a, n] of counts) if (n > (counts.get(best) ?? 0)) best = a;
  return { text: best, meta: { skill: 'judge' } };
}

/** Разбиение составной задачи на подзадачи. */
export function splitTasks(text: string): string[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.filter((l) => parseKey(l)).length >= 2) return lines.filter((l) => parseKey(l));
  const parts = text
    .split(/\n|;|\s+а также\s+|\s+и ещё\s+|\s+and also\s+|\s+plus\s+/i)
    .map((s) => s.trim().replace(/[.,]$/, ''))
    .filter((s) => s.length > 3);
  return parts.length ? parts : [text.trim()];
}
