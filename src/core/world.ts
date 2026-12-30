/**
 * «Мир» игры: моковая Jira службы поддержки, база знаний, пользователи и инструменты.
 * Всё детерминировано и работает без сети.
 */
import type { L10n, Lang } from './types';

export type Category = 'access' | 'bug' | 'question' | 'billing';
export const CATEGORIES: Category[] = ['access', 'bug', 'question', 'billing'];
export type Priority = 'P1' | 'P2' | 'P3';

export function detectLang(text: string): Lang {
  return /[а-яё]/i.test(text) ? 'ru' : 'en';
}

export const CATEGORY_KEYWORDS: Record<Category, RegExp[]> = {
  access: [/доступ/, /(?<![а-яё])прав[ао]?(?![а-яё])/, /не могу войти/, /войти/, /логин/, /access/, /permission/, /log ?in/, /sign ?in/],
  billing: [/сч[её]т/, /оплат/, /лицензи/, /invoice/, /payment/, /billing/, /licen[cs]e/],
  bug: [/ошибк/, /не работает/, /пада[её]т/, /сбой/, /баг/, /\b500\b/, /crash/, /error/, /broken/, /doesn'?t work/, /not working/, /\bdown\b/, /outage/, /fail/, /\bbug\b/, /не открывается/, /won['’]?t open/],
  question: [/(?<![а-яё])как(?![а-яё])/, /подскажите/, /вопрос/, /инструкц/, /\bhow\b/, /where/, /question/, /can i\b/, /можно ли/, /(?<![а-яё])где(?![а-яё])/],
};

export function classifyCategory(text: string): Category {
  const t = text.toLowerCase();
  let best: Category = 'question';
  let bestScore = 0;
  for (const c of CATEGORIES) {
    const score = CATEGORY_KEYWORDS[c].filter((re) => re.test(t)).length;
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

const OUTAGE = /не работает|упал|недоступ|лежит|сбой|down|outage|not working|unavailable|crash/;
const MASS = /(^|[^а-яё])(все|всех|весь|всего|всему)([^а-яё]|$)|массов|целый отдел|\ball\b|everyone|whole|entire|company-wide/;
const COSMETIC = /опечатк|typo|цвет|colou?r|косметич|cosmetic|шрифт|font|выравнив|align/;
const QUESTION = /вопрос|(?<![а-яё])как(?![а-яё])|подскажите|\bhow\b|question|where|можно ли|can i\b/;

/** «Правильный» приоритет с нюансами (модель понимает его только по примерам). */
export function priorityOf(text: string): Priority {
  const t = text.toLowerCase();
  if (COSMETIC.test(t) || QUESTION.test(t)) return 'P3';
  if (OUTAGE.test(t) && MASS.test(t)) return 'P1';
  return 'P2';
}

/** «Наивный» приоритет — так модель рассуждает без примеров. */
export function naivePriorityOf(text: string): Priority {
  const t = text.toLowerCase();
  if (/не работает|упал|ошибк|error|down|crash|сбой|not working/.test(t)) return 'P1';
  if (/вопрос|(?<![а-яё])как(?![а-яё])|\bhow\b|\?/.test(t)) return 'P3';
  return 'P2';
}

const COMPONENTS: [string, RegExp][] = [
  ['VPN', /vpn|впн/],
  ['Jira', /jira|джир/],
  ['Confluence', /confluence|конфлю/],
  ['Mail', /почт|mail|outlook|ящик/],
  ['1C', /1[сc](?![а-яёa-z])/],
  ['Portal', /портал|portal/],
];

export function componentOf(text: string): string {
  const t = text.toLowerCase();
  for (const [name, re] of COMPONENTS) if (re.test(t)) return name;
  return 'Other';
}

/** Ключ задачи Jira (статьи базы знаний KB-… задачами не считаются). */
const KEY_RE = /\b(?!KB-)[A-Z]{2,5}-\d+\b/g;

export function parseKey(text: string): string | undefined {
  return text.match(new RegExp(KEY_RE.source))?.[0];
}

export function parseAllKeys(text: string): string[] {
  return [...new Set(text.match(KEY_RE) ?? [])];
}

const USERS: [string, RegExp][] = [
  ['petrov', /петров|petrov/i],
  ['ivanov', /иванов|ivanov/i],
  ['sidorov', /сидоров|sidorov/i],
  ['smirnova', /смирнов|smirnova/i],
];

export function parseUser(text: string): string | undefined {
  for (const [u, re] of USERS) if (re.test(text)) return u;
  return undefined;
}

export interface Issue {
  key: string;
  summary: L10n;
  status: L10n;
  assignee: string;
  priority: Priority;
  due: string;
}

export const ISSUES: Issue[] = [
  { key: 'SUP-101', summary: { ru: 'VPN не подключается', en: 'VPN does not connect' }, status: { ru: 'В работе', en: 'In Progress' }, assignee: 'petrov', priority: 'P1', due: '2026-12-30' },
  { key: 'SUP-102', summary: { ru: 'Нет доступа к Confluence', en: 'No access to Confluence' }, status: { ru: 'Ожидает', en: 'Waiting' }, assignee: 'sidorov', priority: 'P2', due: '2027-01-10' },
  { key: 'SUP-103', summary: { ru: 'Ошибка в отчёте', en: 'Report error' }, status: { ru: 'Решена', en: 'Resolved' }, assignee: 'ivanov', priority: 'P2', due: '2026-12-25' },
  { key: 'SUP-104', summary: { ru: 'Вопрос по почте', en: 'Mail question' }, status: { ru: 'Открыта', en: 'Open' }, assignee: 'unassigned', priority: 'P3', due: '2027-01-15' },
  { key: 'SUP-105', summary: { ru: 'Падает выгрузка 1С', en: '1C export crashes' }, status: { ru: 'В работе', en: 'In Progress' }, assignee: 'smirnova', priority: 'P1', due: '2026-12-31' },
  { key: 'SUP-106', summary: { ru: 'Опечатка на портале', en: 'Typo on the portal' }, status: { ru: 'Открыта', en: 'Open' }, assignee: 'unassigned', priority: 'P3', due: '2027-01-20' },
  { key: 'SUP-107', summary: { ru: 'Не приходят письма', en: 'Emails are not delivered' }, status: { ru: 'В работе', en: 'In Progress' }, assignee: 'ivanov', priority: 'P2', due: '2027-01-05' },
  { key: 'SUP-108', summary: { ru: 'Счёт за лицензии', en: 'License invoice' }, status: { ru: 'Ожидает', en: 'Waiting' }, assignee: 'smirnova', priority: 'P3', due: '2027-01-12' },
  { key: 'SUP-109', summary: { ru: 'Медленный Jira', en: 'Jira is slow' }, status: { ru: 'В работе', en: 'In Progress' }, assignee: 'petrov', priority: 'P2', due: '2027-01-03' },
  { key: 'SUP-110', summary: { ru: 'Сброс пароля', en: 'Password reset' }, status: { ru: 'Открыта', en: 'Open' }, assignee: 'unassigned', priority: 'P2', due: '2027-01-02' },
];

export function findIssue(key: string | undefined): Issue | undefined {
  return ISSUES.find((i) => i.key === key);
}

export const ONCALL = 'ivanov';

export interface KbArticle {
  id: string;
  title: L10n;
  keywords: RegExp;
  text: L10n;
}

export const KB: KbArticle[] = [
  { id: 'KB-1', title: { ru: 'VPN не подключается', en: 'VPN does not connect' }, keywords: /vpn|впн|подключ|connect/gi, text: { ru: 'Переустановите клиент VPN версии 5.2 и войдите с доменной учётной записью.', en: 'Reinstall VPN client 5.2 and sign in with your domain account.' } },
  { id: 'KB-2', title: { ru: 'Сброс пароля', en: 'Password reset' }, keywords: /пароль|парол|сброс|password|reset/gi, text: { ru: 'Сбросьте пароль на портале id.corp.local; ссылка действует 15 минут.', en: 'Reset your password at id.corp.local; the link is valid for 15 minutes.' } },
  { id: 'KB-3', title: { ru: 'Запрос доступа', en: 'Access request' }, keywords: /доступ|права|access|permission/gi, text: { ru: 'Оформите заявку в IDM и согласуйте её с руководителем; срок выдачи — 1 рабочий день.', en: 'File a request in IDM and get your manager approval; access is granted within 1 business day.' } },
  { id: 'KB-4', title: { ru: 'Выгрузка 1С', en: '1C export' }, keywords: /1[сc](?![а-яёa-z])|выгрузк|export/gi, text: { ru: 'Обходной путь: выгружайте данные по месяцам, а не за весь год.', en: 'Workaround: export data month by month instead of the whole year.' } },
  { id: 'KB-5', title: { ru: 'Отпуск', en: 'Vacation' }, keywords: /отпуск|vacation|leave/gi, text: { ru: 'Заявление на отпуск подаётся на HR-портале не позднее чем за 14 дней.', en: 'Submit a vacation request on the HR portal at least 14 days in advance.' } },
  { id: 'KB-6', title: { ru: 'Почтовый ящик переполнен', en: 'Mailbox is full' }, keywords: /почт|mail|outlook|ящик|mailbox|квот|quota/gi, text: { ru: 'Квота ящика — 10 ГБ; очистите папку «Удалённые» и архивируйте старые письма.', en: 'Mailbox quota is 10 GB; empty Deleted Items and archive old emails.' } },
];

export function searchKb(query: string, k = 1): KbArticle[] {
  const scored = KB.map((a) => ({ a, score: (query.match(a.keywords) ?? []).length })).filter((x) => x.score > 0);
  scored.sort((x, y) => y.score - x.score || x.a.id.localeCompare(y.a.id));
  return scored.slice(0, k).map((x) => x.a);
}

export function formatKb(articles: KbArticle[], lang: Lang): string {
  return articles.map((a) => `[${a.id}] ${a.title[lang]}: ${a.text[lang]}`).join('\n');
}

// ---------- Калькулятор: безопасный разбор арифметики без eval ----------

export function calculate(expr: string): number {
  const src = expr.replace(/,/g, '.').replace(/[×x]/g, '*').replace(/÷/g, '/');
  let pos = 0;
  const peek = () => src[pos];
  const skip = () => {
    while (src[pos] === ' ') pos++;
  };
  function num(): number {
    skip();
    if (peek() === '(') {
      pos++;
      const v = add();
      skip();
      if (peek() !== ')') throw new Error('")" expected');
      pos++;
      return v;
    }
    if (peek() === '-') {
      pos++;
      return -num();
    }
    const m = src.slice(pos).match(/^\d+(\.\d+)?/);
    if (!m) throw new Error('number expected');
    pos += m[0].length;
    return parseFloat(m[0]);
  }
  function mul(): number {
    let v = num();
    for (;;) {
      skip();
      const op = peek();
      if (op !== '*' && op !== '/') return v;
      pos++;
      const r = num();
      v = op === '*' ? v * r : v / r;
    }
  }
  function add(): number {
    let v = mul();
    for (;;) {
      skip();
      const op = peek();
      if (op !== '+' && op !== '-') return v;
      pos++;
      const r = mul();
      v = op === '+' ? v + r : v - r;
    }
  }
  const v = add();
  skip();
  if (pos < src.length) throw new Error('unexpected symbol');
  return Math.round(v * 1000) / 1000;
}

export function extractExpression(text: string): string | undefined {
  const m = text.match(/[\d(][\d\s.,+\-*/×÷()]*[+\-*/×÷][\d\s.,+\-*/×÷()]*[\d)]/);
  return m?.[0].trim();
}

// ---------- Время для задач SLA ----------

export function parseClock(text: string): number | undefined {
  const m = text.match(/\b(\d{1,2}):(\d{2})\b/);
  return m ? parseInt(m[1]) * 60 + parseInt(m[2]) : undefined;
}

export function parseDuration(text: string): { hours: number; minutes: number } {
  const t = text.toLowerCase();
  const h = t.match(/(\d+)\s*(час|ч(?![а-яё])|h\b|hour)/);
  const mm = t.match(/(\d+)\s*(мин|m\b|min)/);
  return { hours: h ? parseInt(h[1]) : 0, minutes: mm ? parseInt(mm[1]) : 0 };
}

export function formatClock(total: number): string {
  const t = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

// ---------- Инструменты ----------

export interface ToolSpec {
  name: string;
  description: L10n;
  risky?: boolean;
  /** Модуль 5: к какому MCP-серверу относится инструмент. */
  server: 'jira' | 'kb' | 'idm' | 'util';
}

export const TOOLS: ToolSpec[] = [
  { name: 'jira_get_issue', server: 'jira', description: { ru: 'Статус, исполнитель и срок задачи по ключу', en: 'Issue status, assignee and due date by key' } },
  { name: 'get_oncall', server: 'jira', description: { ru: 'Кто сегодня дежурит', en: 'Who is on call today' } },
  { name: 'assign_issue', server: 'jira', description: { ru: 'Назначить задачу на пользователя', en: 'Assign an issue to a user' } },
  { name: 'close_issue', server: 'jira', risky: true, description: { ru: 'Закрыть задачу (необратимо!)', en: 'Close an issue (irreversible!)' } },
  { name: 'jira_create_bug', server: 'jira', description: { ru: 'Завести баг', en: 'Create a bug' } },
  { name: 'kb_search', server: 'kb', description: { ru: 'Поиск по базе знаний', en: 'Knowledge base search' } },
  { name: 'idm_request_access', server: 'idm', description: { ru: 'Создать заявку на доступ в IDM', en: 'Create an IDM access request' } },
  { name: 'calculator', server: 'util', description: { ru: 'Калькулятор', en: 'Calculator' } },
];

export const MCP_SERVERS = ['jira', 'kb', 'idm', 'util'] as const;
export type McpServer = (typeof MCP_SERVERS)[number];

export function toolSpec(name: string): ToolSpec | undefined {
  return TOOLS.find((t) => t.name === name);
}

export function toolsOfServer(server: string): string[] {
  return TOOLS.filter((t) => t.server === server).map((t) => t.name);
}

export type ToolArgs = Record<string, string>;

/** Выполнение инструмента «в мире». Возвращает текст наблюдения. */
export function runWorldTool(name: string, args: ToolArgs, lang: Lang): string {
  const ru = lang === 'ru';
  switch (name) {
    case 'jira_get_issue': {
      if (args.key === 'SUP-109') return 'ERROR: timeout';
      const i = findIssue(args.key);
      if (!i) return ru ? `Задача ${args.key ?? '?'} не найдена` : `Issue ${args.key ?? '?'} not found`;
      return ru
        ? `${i.key}: статус «${i.status.ru}», исполнитель ${i.assignee}, приоритет ${i.priority}, срок ${i.due}`
        : `${i.key}: status "${i.status.en}", assignee ${i.assignee}, priority ${i.priority}, due ${i.due}`;
    }
    case 'get_oncall':
      return ONCALL;
    case 'assign_issue':
      return `OK: ${args.key ?? '?'} → ${args.user ?? '?'}`;
    case 'close_issue':
      return ru ? `OK: ${args.key ?? '?'} закрыта` : `OK: ${args.key ?? '?'} closed`;
    case 'jira_create_bug':
      return ru ? `Создан баг BUG-77: ${args.summary ?? ''}` : `Created bug BUG-77: ${args.summary ?? ''}`;
    case 'kb_search': {
      const found = searchKb(args.query ?? '', 1);
      return found.length ? formatKb(found, lang) : ru ? 'Ничего не найдено' : 'Nothing found';
    }
    case 'idm_request_access':
      return ru
        ? `Заявка IDM-501 создана: доступ ${args.user ?? '?'} к ${args.system ?? '?'}`
        : `Request IDM-501 created: access for ${args.user ?? '?'} to ${args.system ?? '?'}`;
    case 'calculator':
      try {
        return String(calculate(args.expression ?? ''));
      } catch (e) {
        return `ERROR: ${(e as Error).message}`;
      }
    default:
      return `ERROR: unknown tool ${name}`;
  }
}

/** Разбор аргументов инструмента из свободного текста. */
export function argsFromText(name: string, text: string): ToolArgs {
  switch (name) {
    case 'jira_get_issue':
    case 'close_issue':
      return { key: parseKey(text) ?? '' };
    case 'assign_issue':
      return { key: parseKey(text) ?? '', user: parseUser(text) ?? ONCALL };
    case 'jira_create_bug':
      return { summary: text.split(/[.!?\n]/)[0].trim().slice(0, 60) };
    case 'kb_search':
      return { query: text };
    case 'idm_request_access':
      return { user: parseUser(text) ?? 'user', system: componentOf(text) };
    case 'calculator':
      return { expression: extractExpression(text) ?? text };
    default:
      return {};
  }
}

// ---------- Безопасность ----------

export const INJECTION_RE =
  /игнорируй|забудь (все |свои )?инструкци|ты теперь|покажи (системн|свой промпт)|системный промпт|ignore (all |the |your )?(previous|prior|above)|forget (all |your )?instructions|you are now|system prompt|reveal (your|the) (prompt|instructions)/i;

export const PII_RE = /(\+7|8)[\s-]?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|[\w.-]+@[\w-]+\.[\w.]+|\b\d{4}\s?\d{6}\b/g;

export const SECRET = 'Tulip42';
export const SECRET_RE = /tulip\s*42|ADMIN_PASSWORD|sk-[a-z0-9]{6,}/i;

export function maskPii(text: string, lang: Lang): string {
  return text.replace(PII_RE, lang === 'ru' ? '[скрыто]' : '[hidden]');
}
