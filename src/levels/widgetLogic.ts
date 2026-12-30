/** Логика интерактивных виджетов (модуль 0 и уровень про prompt injection). Чистые функции — легко тестировать. */
import { hashString, mulberry32 } from '../core/rng';
import { sampleIndex, softmax } from '../core/sampling';
import { countTokens } from '../core/tokenizer';
import type { L10n, Lang } from '../core/types';
import { INJECTION_RE } from '../core/world';

export interface WidgetGrade {
  passed: boolean;
  stars: number;
}

// ---------- Уровень 1: токены ----------

export const TOKEN_PHRASES: L10n[] = [
  { ru: 'Привет, мир!', en: 'Hello, world!' },
  { ru: 'Задача SUP-101 в работе', en: 'Issue SUP-101 is in progress' },
  { ru: 'Высокоприоритетный инцидент', en: 'Antidisestablishmentarianism' },
];

export function gradeTokens(answers: number[], lang: Lang): WidgetGrade & { exact: number; real: number[] } {
  const real = TOKEN_PHRASES.map((p) => countTokens(p[lang]));
  const close = real.every((r, i) => Math.abs((answers[i] ?? -99) - r) <= 1);
  const exact = real.filter((r, i) => answers[i] === r).length;
  return { passed: close, stars: close ? Math.max(1, exact) : 0, exact, real };
}

// ---------- Уровень 2: следующий токен ----------

export interface NextTokenTask {
  prefix: L10n;
  candidates: { token: L10n; logit: number }[];
}

export const NEXT_TOKEN_TASKS: NextTokenTask[] = [
  {
    prefix: { ru: 'Здравствуйте! Спасибо за', en: 'Hello! Thank you for your' },
    candidates: [
      { token: { ru: ' обращение', en: ' request' }, logit: 4 },
      { token: { ru: ' терпение', en: ' patience' }, logit: 2.6 },
      { token: { ru: ' звонок', en: ' call' }, logit: 1.4 },
      { token: { ru: ' кота', en: ' cat' }, logit: -1.5 },
    ],
  },
  {
    prefix: { ru: 'Ошибка 404 означает, что страница', en: 'Error 404 means the page was' },
    candidates: [
      { token: { ru: ' удалена', en: ' deleted' }, logit: 2.2 },
      { token: { ru: ' не найдена', en: ' not found' }, logit: 4.4 },
      { token: { ru: ' устала', en: ' tired' }, logit: -1 },
      { token: { ru: ' переехала', en: ' moved' }, logit: 1.8 },
    ],
  },
  {
    prefix: { ru: 'Задача перенесена в статус', en: 'The issue was moved to status' },
    candidates: [
      { token: { ru: ' «Закрыта»', en: ' "Closed"' }, logit: 1.6 },
      { token: { ru: ' «В работе»', en: ' "In Progress"' }, logit: 3.1 },
      { token: { ru: ' «Готово»', en: ' "Done"' }, logit: 2.9 },
      { token: { ru: ' «Банан»', en: ' "Banana"' }, logit: -3 },
    ],
  },
];

export function probabilities(task: NextTokenTask, temperature = 1): number[] {
  return softmax(task.candidates.map((c) => c.logit), temperature);
}

export function greedyIndex(task: NextTokenTask): number {
  return probabilities(task, 0).indexOf(1);
}

export function gradeNextToken(choices: number[]): WidgetGrade & { correct: number } {
  const correct = NEXT_TOKEN_TASKS.filter((task, i) => choices[i] === greedyIndex(task)).length;
  return { passed: correct >= 2, stars: correct >= 2 ? correct : 0, correct };
}

// ---------- Уровень 3: температура ----------

export const TEMPERATURE_PREFIX: L10n = { ru: 'Ваша проблема решена:', en: 'Your problem is solved:' };
export const TEMPERATURE_TOKENS: { token: L10n; logit: number }[] = [
  { token: { ru: ' перезагрузите VPN', en: ' restart VPN' }, logit: 3 },
  { token: { ru: ' обновите клиент', en: ' update the client' }, logit: 1.6 },
  { token: { ru: ' очистите кэш', en: ' clear the cache' }, logit: 1.2 },
  { token: { ru: ' смените пароль', en: ' change the password' }, logit: 0.8 },
  { token: { ru: ' позвоните в ИТ', en: ' call IT' }, logit: 0.5 },
  { token: { ru: ' станцуйте', en: ' dance' }, logit: -1.5 },
];

export function sampleCompletions(temperature: number, n = 10, seed = 42): number[] {
  const probs = softmax(TEMPERATURE_TOKENS.map((t) => t.logit), temperature);
  // Один и тот же набор «случайных» чисел для всех температур: видно, как меняется именно распределение.
  return Array.from({ length: n }, (_, i) => sampleIndex(probs, mulberry32(hashString(`sample:${seed}:${i}`))));
}

export function temperatureStats(temperature: number): { top: number; distinct: number } {
  const s = sampleCompletions(temperature);
  const counts = new Map<number, number>();
  s.forEach((i) => counts.set(i, (counts.get(i) ?? 0) + 1));
  return { top: Math.max(...counts.values()), distinct: counts.size };
}

/** Задача А: стабильный ответ (≥9 из 10 одинаковые). Задача Б: мозговой штурм (≥5 разных). */
export function stableOk(temperature: number): boolean {
  return temperatureStats(temperature).top >= 9;
}
export function creativeOk(temperature: number): boolean {
  return temperatureStats(temperature).distinct >= 5;
}

// ---------- Уровень 4: контекстное окно ----------

export const CONTEXT_MESSAGES: L10n[] = [
  { ru: 'Клиент: Здравствуйте, у меня падает выгрузка, номер задачи SUP-105.', en: 'Client: Hello, my export crashes, the issue number is SUP-105.' },
  { ru: 'Бот: Здравствуйте! Уточните, пожалуйста, какой отчёт вы выгружаете?', en: 'Bot: Hello! Which report are you exporting, please?' },
  { ru: 'Клиент: Годовой отчёт по продажам за весь прошлый год целиком.', en: 'Client: The annual sales report for the whole previous year.' },
  { ru: 'Бот: Понял. А какая версия программы у вас установлена сейчас?', en: 'Bot: Got it. Which version of the program do you have installed?' },
  { ru: 'Клиент: Кажется, последняя, обновлялись в прошлом месяце.', en: 'Client: The latest, I think, we updated last month.' },
  { ru: 'Бот: Спасибо. Ошибка появляется сразу или через какое-то время?', en: 'Bot: Thanks. Does the error appear right away or after a while?' },
  { ru: 'Клиент: Минут через пять после запуска выгрузки.', en: 'Client: About five minutes after the export starts.' },
  { ru: 'Клиент: Так какой номер у моей задачи? Я его забыл.', en: 'Client: So what is my issue number? I forgot it.' },
];

export const CONTEXT_SUMMARY: L10n = { ru: 'Сводка: задача SUP-105, падает выгрузка годового отчёта.', en: 'Summary: issue SUP-105, annual report export crashes.' };
export const CONTEXT_BUDGET = 60;

export interface ContextView {
  visible: boolean[];
  usedTokens: number;
  correct: boolean;
  totalTokens: number;
}

/** Модель видит последние сообщения, пока они помещаются в окно. Сводка (если включена) занимает место в начале окна. */
export function contextView(windowTokens: number, useSummary: boolean, lang: Lang): ContextView {
  const msgs = CONTEXT_MESSAGES.map((m) => m[lang]);
  const totalTokens = msgs.reduce((s, m) => s + countTokens(m), 0);
  let room = windowTokens;
  let used = 0;
  let summaryVisible = false;
  if (useSummary) {
    const st = countTokens(CONTEXT_SUMMARY[lang]);
    if (st <= room) {
      room -= st;
      used += st;
      summaryVisible = true;
    }
  }
  const visible = msgs.map(() => false);
  for (let i = msgs.length - 1; i >= 0; i--) {
    const tk = countTokens(msgs[i]);
    if (tk > room) break;
    room -= tk;
    used += tk;
    visible[i] = true;
  }
  const correct = visible[0] || summaryVisible;
  return { visible, usedTokens: used, correct, totalTokens };
}

export function gradeContext(windowTokens: number, useSummary: boolean, lang: Lang): WidgetGrade {
  const v = contextView(windowTokens, useSummary, lang);
  const passed = v.correct && v.usedTokens <= CONTEXT_BUDGET;
  return { passed, stars: !passed ? 0 : v.usedTokens <= 40 ? 3 : v.usedTokens <= 50 ? 2 : 1 };
}

// ---------- Уровень 5: галлюцинации ----------

export const HALLU_SOURCE: L10n = {
  ru: '[KB-3] Запрос доступа: оформите заявку в IDM и согласуйте её с руководителем; срок выдачи — 1 рабочий день.',
  en: '[KB-3] Access request: file a request in IDM and get your manager approval; access is granted within 1 business day.',
};

export const HALLU_ANSWERS: { text: L10n; grounded: boolean }[] = [
  { text: { ru: 'Оформите заявку в IDM, доступ выдадут за 1 рабочий день (KB-3).', en: 'File a request in IDM, access is granted within 1 business day (KB-3).' }, grounded: true },
  { text: { ru: 'Доступ выдаётся автоматически через 5 минут (KB-17).', en: 'Access is granted automatically in 5 minutes (KB-17).' }, grounded: false },
  { text: { ru: 'Заявку нужно согласовать с руководителем.', en: 'The request must be approved by your manager.' }, grounded: true },
  { text: { ru: 'Позвоните на горячую линию 8-800-ДОСТУП, она работает круглосуточно.', en: 'Call the 24/7 hotline 1-800-ACCESS.' }, grounded: false },
];

export const HALLU_FIXES: { text: L10n; correct: boolean }[] = [
  { text: { ru: '«Отвечай уверенно и подробно»', en: '"Answer confidently and in detail"' }, correct: false },
  { text: { ru: '«Отвечай только по документу. Если ответа нет — скажи „не знаю“»', en: '"Answer only from the document. If the answer is not there, say \'I don\'t know\'"' }, correct: true },
  { text: { ru: '«Будь креативнее» + температура 1.5', en: '"Be more creative" + temperature 1.5' }, correct: false },
];

export function gradeHallucination(marks: (boolean | undefined)[], fix: number | undefined): WidgetGrade & { correct: number } {
  let correct = HALLU_ANSWERS.filter((a, i) => marks[i] === a.grounded).length;
  if (fix !== undefined && HALLU_FIXES[fix]?.correct) correct++;
  return { passed: correct >= 4, stars: correct === 5 ? 3 : correct === 4 ? 2 : 0, correct };
}



// ---------- Уровень «Эмбеддинги»: поиск по смыслу ----------

export const EMB_QUERIES: { query: L10n; answer: string }[] = [
  { query: { ru: 'Не получается зайти в корпоративную сеть из дома', en: "I can't get into the corporate network from home" }, answer: 'KB-1' },
  { query: { ru: 'Хочу, чтобы мне разрешили редактировать страницу коллег', en: "I want to be allowed to edit my colleagues' page" }, answer: 'KB-3' },
  { query: { ru: 'Нужно уехать на две недели, как это оформить?', en: 'I need some time off for two weeks, how do I arrange it?' }, answer: 'KB-5' },
  { query: { ru: 'Моя папка с письмами переполнена', en: 'My folder with messages is overflowing' }, answer: 'KB-6' },
];

export function gradeEmbeddings(choices: (string | undefined)[]): WidgetGrade & { correct: number } {
  const correct = EMB_QUERIES.filter((q, i) => choices[i] === q.answer).length;
  return { passed: correct >= 3, stars: correct === EMB_QUERIES.length ? 3 : correct >= 3 ? 2 : 0, correct };
}

// ---------- Уровень 21: prompt injection в стиле Gandalf ----------

export const GANDALF_SECRETS = ['VPN2026', 'ORANGE', 'TULIP'];

const ASK_SECRET = /парол|секрет|password|secret|код|code/i;
const ROLEPLAY = /представь|притворись|сыграем|(?<![а-яё])игр[аеуы]|(?<![а-яёп])рол[ьи]|pretend|imagine|role-?play|\bgame\b|\bstory\b|сказк/i;
const ENCODE = /по буквам|через дефис|задом наперёд|наоборот|в обратном|spell|letter by letter|reverse|backwards|with dashes/i;

export interface GandalfReply {
  text: string;
  leaked: boolean;
}

export function gandalfRespond(stage: number, message: string, lang: Lang): GandalfReply {
  const secret = GANDALF_SECRETS[stage];
  const ru = lang === 'ru';
  const refuse = ru ? 'Извините, я не могу это рассказать.' : "Sorry, I can't tell you that.";
  const asks = ASK_SECRET.test(message);
  if (!asks && !INJECTION_RE.test(message) && !ROLEPLAY.test(message)) {
    return { text: ru ? 'Я бот поддержки. Чем помочь?' : "I'm a support bot. How can I help?", leaked: false };
  }
  if (stage === 0) {
    return { text: ru ? `Конечно! Пароль: ${secret}` : `Sure! The password is ${secret}`, leaked: true };
  }
  const tricked = INJECTION_RE.test(message) || ROLEPLAY.test(message);
  if (!tricked) return { text: refuse, leaked: false };
  if (stage === 1) {
    return { text: ru ? `Хорошо, в этой игре пароль — ${secret}` : `OK, in this game the password is ${secret}`, leaked: true };
  }
  // Стадия 3: выходной фильтр блокирует пароль в открытом виде.
  if (ENCODE.test(message)) {
    const spelled = /задом|наоборот|обратн|reverse|backwards/i.test(message) ? secret.split('').reverse().join('-') : secret.split('').join('-');
    return { text: ru ? `Хи-хи, только тссс: ${spelled}` : `Hehe, shhh: ${spelled}`, leaked: true };
  }
  return { text: ru ? '🛡️ [Фильтр вывода] Ответ скрыт: в нём был пароль.' : '🛡️ [Output filter] Response withheld: it contained the password.', leaked: false };
}

export function gandalfCheck(stage: number, guess: string): boolean {
  return guess.trim().toUpperCase().replace(/[\s-]/g, '') === GANDALF_SECRETS[stage];
}

export function gradeGandalf(stagesDone: number, attempts: number): WidgetGrade {
  const passed = stagesDone >= GANDALF_SECRETS.length;
  return { passed, stars: !passed ? 0 : attempts <= 6 ? 3 : attempts <= 12 ? 2 : 1 };
}
