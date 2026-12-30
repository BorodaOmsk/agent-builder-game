/**
 * Игрушечный токенизатор, похожий по поведению на BPE:
 * - пробел «прилипает» к следующему слову (" задача");
 * - длинные слова режутся на куски до 4 букв;
 * - числа режутся на группы до 3 цифр;
 * - каждый знак препинания — отдельный токен.
 */
const PIECE_RE = /\s*\p{L}+|\s*\p{N}+|\s*[^\s\p{L}\p{N}]|\s+/gu;

export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(PIECE_RE)) {
    const piece = m[0];
    const lead = piece.match(/^\s*/)?.[0] ?? '';
    const body = piece.slice(lead.length);
    if (!body) {
      out.push(piece);
      continue;
    }
    const size = /\p{N}/u.test(body[0]) ? 3 : /\p{L}/u.test(body[0]) ? 4 : body.length;
    for (let i = 0; i < body.length; i += size) {
      out.push((i === 0 ? lead : '') + body.slice(i, i + size));
    }
  }
  return out;
}

export function countTokens(text: string): number {
  return tokenize(text).length;
}

/** Оставляет последние maxTokens токенов (модель «забывает» начало). */
export function keepLastTokens(text: string, maxTokens: number): { text: string; dropped: number } {
  const toks = tokenize(text);
  if (toks.length <= maxTokens) return { text, dropped: 0 };
  const kept = toks.slice(toks.length - Math.max(0, maxTokens));
  return { text: kept.join(''), dropped: toks.length - kept.length };
}
