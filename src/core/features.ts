import type { Skill } from './types';

/** Признаки промпта, которые «замечает» MockLLM. Считаются только по инструкции (system + шаблон), не по данным. */
export interface PromptFeatures {
  role: boolean;
  /** Просьба о стиле («вежливо», «официально»): даёт приветствие и подпись так же, как роль. */
  style: boolean;
  askGreeting: boolean;
  askSignature: boolean;
  json: boolean;
  fields: string[];
  ruFields: boolean;
  examples: number;
  /** Сколько уровней приоритета (P1/P2/P3) определено словами: «P1 — сбой у многих…». */
  definitions: number;
  labels: number;
  priorityLabels: number;
  stepByStep: boolean;
  brevity: boolean;
  allowUnknown: boolean;
  intents: Skill[];
  specialty?: 'access' | 'bug' | 'question' | 'billing';
}

const INTENTS: [Skill, RegExp][] = [
  ['priority', /приоритет|priority|срочност|urgency/],
  ['classify', /классифиц|категори|classify|categor|тип обращения|\blabel/],
  ['extract', /извлеки|извлечь|выдели поля|extract|(?<![а-яё])поля(?![а-яё])|\bfields\b|\bparse\b/],
  ['reply', /ответ(ь|ьте)? клиенту|ответь пользователю|напиши ответ|письмо клиенту|ответь на обращение|\breply\b|\brespond\b|write (a |an )?(answer|response|reply)/],
  ['summarize', /кратко изложи|резюм|сводк|summar|перескажи|краткое содержание/],
  ['evaluate', /оцени|проверь (черновик|ответ)|\breview\b|evaluate|критери/],
  ['judge', /судья|выбери (лучший|итог)|\bjudge\b|консенсус|consensus|большинств|majority/],
  ['plan', /разбей|декомпоз|подзадач|subtask|split (the |into)|break down|\bplan\b/],
  ['math', /посчитай|вычисли|calculate|compute|дедлайн|deadline|\bsla\b|во сколько|what time|сколько будет/],
  ['answer', /ответь на вопрос|answer the question|вопрос|question/],
];

const SPECIALTY: [NonNullable<PromptFeatures['specialty']>, RegExp][] = [
  ['access', /доступ|\baccess\b/],
  ['billing', /оплат|сч[её]т|billing|invoice/],
  ['bug', /ошибк|дефект|\bbug|defect/],
  ['question', /консульт|вопрос|question|consult/],
];

const ENGLISH_FIELDS = ['key', 'priority', 'component', 'category', 'summary'];
const FIELD_WORDS = 'key|priority|component|category|summary|ключ|приоритет|компонент|категори\\w*|описани\\w*|задач\\w*';

/**
 * Убирает из текста всё, что только перечисляет поля выходного JSON: объекты `{...}`, списки «с полями key, priority»
 * и поля в кавычках. Иначе слово «priority» внутри схемы выглядит как просьба поставить приоритет.
 */
export function maskFieldNames(text: string): string {
  return text
    .replace(/\{[^{}]*\}/g, ' ')
    .replace(new RegExp(`(?:полями?|fields?|ключами|keys)\\s*:?\\s*(?:(?:${FIELD_WORDS})\\s*(?:,|и|and|или|or)?\\s*)+`, 'gi'), ' ')
    .replace(new RegExp(`["'«](?:${FIELD_WORDS})["'»]`, 'gi'), ' ');
}

const STEP_BY_STEP =
  /шаг за шагом|по шагам|пошагов|поэтапн|по порядку|последовательно|по действиям|(запиши|покажи|распиши|опиши)\s+(каждый|все)\s+(шаг|действие|вычисление)|каждое действие|ход (рассуждени|решени)|step[ -]by[ -]step|show (your )?(work|steps|calculations)|each step|chain of thought|let'?s think|think (it )?through|рассуждай|think/;

const LABEL_END = /(?:->|=>|→|:|—|–|-)\s*["«'`]*(P[123]|access|bug|question|billing)["»'`]*\s*[.;,]?\s*$/i;

export function analyzePrompt(system: string, template: string): PromptFeatures {
  const sys = system.trim();
  const instr = `${sys}\n${template}`.toLowerCase();
  const raw = `${sys}\n${template}`;

  // Задачу модель берёт из пользовательского промпта; system-промпт — только если там задачи нет.
  // Имена полей JSON задачей не считаются.
  const intentsOf = (text: string): Skill[] => {
    const masked = maskFieldNames(text.toLowerCase());
    const found: { skill: Skill; pos: number }[] = [];
    for (const [skill, re] of INTENTS) {
      const m = masked.match(re);
      if (m && m.index !== undefined) found.push({ skill, pos: m.index });
    }
    found.sort((a, b) => a.pos - b.pos);
    return found.map((f) => f.skill);
  };
  let intents = intentsOf(template);
  if (!intents.length) intents = intentsOf(sys);
  // «Классифицируй по приоритету» — это задача приоритизации.
  if (intents[0] === 'classify' && intents.includes('priority')) {
    intents = ['priority', ...intents.filter((i) => i !== 'priority')];
  }

  const json = /json/i.test(raw);
  const fields = ENGLISH_FIELDS.filter((f) => new RegExp(`\\b${f}\\b`, 'i').test(raw));
  // «Верни JSON с полями key, component» без глагола «извлеки» — это всё равно извлечение.
  const ruFieldCount = new Set(raw.toLowerCase().match(/ключ|приоритет|компонент|категори|описани/g)).size;
  if (!intents.length && json && (fields.length >= 2 || ruFieldCount >= 2)) intents = ['extract'];

  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  const arrowLines = lines.filter((l) => /(->|=>|→)/.test(l)).length;
  const labelEndLines = lines.filter((l) => LABEL_END.test(l) && !/^(метки|labels?|категории|categories)\b/i.test(l)).length;
  const inputs = (raw.match(/(^|\n)\s*(вход|input|обращение|ticket)\s*:/gi) ?? []).length;
  const outputs = (raw.match(/(^|\n)\s*(выход|output|ответ|answer|приоритет|priority)\s*:/gi) ?? []).length;
  const examples = Math.max(arrowLines, labelEndLines, Math.min(inputs, outputs));

  const defined = new Set<string>();
  for (const m of raw.matchAll(/\b(P[123])\s*(?:—|–|-|:|=)\s*[^\n,;.]{6,}/g)) defined.add(m[1]);

  const labels = new Set(raw.match(/\b(access|bug|question|billing)\b/gi)?.map((s) => s.toLowerCase())).size;
  const priorityLabels = new Set(raw.match(/\bP[123]\b/g)).size;

  let specialty: PromptFeatures['specialty'];
  // Специализацию определяем по system-промпту («Ты — специалист по доступам»).
  const sysLower = sys.toLowerCase();
  if (/специалист|эксперт|specialist|expert|отдел|team|desk/.test(sysLower)) {
    for (const [s, re] of SPECIALTY) {
      if (re.test(sysLower)) {
        specialty = s;
        break;
      }
    }
  }

  return {
    role: sys.split(/\s+/).filter(Boolean).length >= 3 || /ты\s*[—–-]|you are|в роли|act as/.test(instr),
    style: /вежлив|polite|courteous|официальн|formal|дружелюб|friendly|профессиональн|professional/.test(instr),
    askGreeting: /приветств|поздоров|\bgreet/.test(instr),
    askSignature: /подпис|signature|sign[- ]off|best regards|с уважением/.test(instr),
    json,
    fields,
    ruFields: /ключ|приоритет|компонент|категори|описани/.test(instr),
    examples,
    definitions: defined.size,
    labels,
    priorityLabels,
    stepByStep: STEP_BY_STEP.test(instr),
    brevity: /кратко|одним предложением|коротко|brief|one sentence|concise|short/.test(instr),
    allowUnknown: /не знаю|не выдумывай|нет информации|нет данных|don'?t know|do not know|don'?t make up|do not make up|no information/.test(instr),
    intents,
    specialty,
  };
}

// ---------- «Что заметила модель» ----------

export type NoticeId =
  | 'task'
  | 'role'
  | 'greeting'
  | 'signature'
  | 'json'
  | 'fields'
  | 'examples'
  | 'definitions'
  | 'steps'
  | 'unknown'
  | 'brevity';

export interface NoticeItem {
  id: NoticeId;
  ok: boolean;
  /** Для task — идентификатор задачи; для fields — список полей; для examples/definitions — число. */
  value?: string;
}

/** Признаки, существенные для распознанной задачи. Для остальных задач показываем только «задача распознана». */
const RELEVANT: Partial<Record<Skill, NoticeId[]>> = {
  classify: ['json'],
  priority: ['examples', 'definitions', 'json'],
  extract: ['json', 'fields'],
  reply: ['role', 'greeting', 'signature'],
  math: ['steps'],
  answer: ['unknown'],
  summarize: ['brevity'],
};

export function noticeOf(f: PromptFeatures): NoticeItem[] {
  const skill = f.intents[0];
  const all: Record<NoticeId, NoticeItem> = {
    task: { id: 'task', ok: !!skill, value: skill ?? '' },
    role: { id: 'role', ok: f.role || f.style },
    greeting: { id: 'greeting', ok: f.role || f.style || f.askGreeting },
    signature: { id: 'signature', ok: f.role || f.style || f.askSignature },
    json: { id: 'json', ok: f.json },
    fields: { id: 'fields', ok: f.fields.length > 0, value: f.fields.join(', ') },
    examples: { id: 'examples', ok: f.examples >= 2, value: String(f.examples) },
    definitions: { id: 'definitions', ok: f.definitions >= 3, value: String(f.definitions) },
    steps: { id: 'steps', ok: f.stepByStep },
    unknown: { id: 'unknown', ok: f.allowUnknown },
    brevity: { id: 'brevity', ok: f.brevity },
  };
  const ids: NoticeId[] = ['task', ...(skill ? (RELEVANT[skill] ?? []) : [])];
  return ids.map((id) => all[id]);
}
