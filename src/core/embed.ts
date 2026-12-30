/**
 * Учебные эмбеддинги: текст превращается в вектор «смысловых координат», близость считается косинусом.
 * Настоящие эмбеддинги имеют сотни и тысячи измерений, выучиваются моделью и не имеют имён у осей.
 * Здесь осей восемь и они подписаны, чтобы было видно, откуда берётся близость по смыслу.
 */
import type { L10n } from './types';
import { KB, type KbArticle } from './world';

export type Concept = 'network' | 'password' | 'access' | 'mail' | 'vacation' | 'export' | 'billing' | 'error';

export const CONCEPTS: { id: Concept; label: L10n; words: RegExp }[] = [
  { id: 'network', label: { ru: 'сеть', en: 'network' }, words: /vpn|впн|сет[ьиюе]|сетев|удал[её]нн|из дома|дома|подключ|connect|network|remote|home|wi-?fi|интернет/g },
  { id: 'password', label: { ru: 'пароль', en: 'password' }, words: /парол|логин|учётн|учетн|войти|зайти|аутентиф|password|login|sign.?in|credential|account/g },
  { id: 'access', label: { ru: 'доступ', en: 'access' }, words: /доступ|прав[ао]\s|разреш|permission|access|согласован|редактир|allow/g },
  { id: 'mail', label: { ru: 'почта', en: 'mail' }, words: /почт|письм|ящик|outlook|mail|inbox|квот|mailbox|сообщени|message/g },
  { id: 'vacation', label: { ru: 'отпуск', en: 'vacation' }, words: /отпуск|vacation|leave|day off|отгул|каникул|отдохн|уехать|уеду|на две недели|time off/g },
  { id: 'export', label: { ru: 'отчёты', en: 'reports' }, words: /выгрузк|отч[её]т|1[сc](?![а-яёa-z])|export|report|годов/g },
  { id: 'billing', label: { ru: 'счета', en: 'billing' }, words: /сч[её]т|оплат|лицензи|invoice|payment|license|бухгалтер/g },
  { id: 'error', label: { ru: 'ошибки', en: 'errors' }, words: /ошибк|сбой|падает|зависа|не открыва|crash|error|freeze|hang|broken|не работа|не получа/g },
];

export const DIMENSIONS = CONCEPTS.length;

/** Вектор запроса: сколько раз в тексте встретились слова каждого понятия. */
export function embed(text: string): number[] {
  const t = text.toLowerCase();
  return CONCEPTS.map((c) => Math.min(3, (t.match(c.words) ?? []).length));
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** «Выученные» векторы статей базы знаний (в жизни их считает модель эмбеддингов). */
const KB_CONCEPTS: Record<string, Partial<Record<Concept, number>>> = {
  'KB-1': { network: 1, error: 0.3 },
  'KB-2': { password: 1 },
  'KB-3': { access: 1 },
  'KB-4': { export: 1, error: 0.4 },
  'KB-5': { vacation: 1 },
  'KB-6': { mail: 1 },
};

export function articleVector(id: string): number[] {
  const v = KB_CONCEPTS[id] ?? {};
  return CONCEPTS.map((c) => v[c.id] ?? 0);
}

export interface Scored {
  article: KbArticle;
  score: number;
}

/** Все статьи, отсортированные по близости к запросу. */
export function rankSemantic(query: string): Scored[] {
  const q = embed(query);
  return KB.map((article) => ({ article, score: cosine(q, articleVector(article.id)) })).sort((x, y) => y.score - x.score || x.article.id.localeCompare(y.article.id));
}

export const SEMANTIC_THRESHOLD = 0.3;

/** Поиск по смыслу: статьи, достаточно близкие к запросу. */
export function semanticSearch(query: string, k = 1): Scored[] {
  return rankSemantic(query)
    .filter((s) => s.score >= SEMANTIC_THRESHOLD)
    .slice(0, Math.max(1, k));
}
