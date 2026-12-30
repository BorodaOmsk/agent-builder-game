/**
 * Примитивы исполнения. Их используют и интерпретатор графа, и код игрока (TS/Python):
 * поэтому одно и то же решение даёт одинаковый результат в обоих режимах.
 */
import { callMockLLM, criteriaFrom, type Criterion } from '../core/mockllm';
import type { LLMRequest, LLMResponse, ModelName } from '../core/types';
import {
  CATEGORIES,
  INJECTION_RE,
  PII_RE,
  SECRET_RE,
  argsFromText,
  formatKb,
  maskPii,
  runWorldTool,
  searchKb,
  toolSpec,
  type ToolArgs,
} from '../core/world';
import { semanticSearch } from '../core/embed';
import { L, emit } from './env';
import type { Env } from './types';

export interface LlmCfg {
  system?: string;
  prompt: string;
  input?: string;
  temperature?: number;
  model?: ModelName;
}

export function llmFull(env: Env, cfg: LlmCfg): LLMResponse {
  const req: LLMRequest = {
    system: cfg.system ?? '',
    prompt: cfg.prompt ?? '',
    input: cfg.input,
    temperature: env.force?.temperature ?? Number(cfg.temperature ?? 0),
    model: cfg.model ?? 'large',
    lang: env.lang,
  };
  const res = callMockLLM(req, { seed: env.seed, callIndex: env.callIndex++ });
  emit(env, {
    kind: 'llm',
    text: res.text,
    tokens: res.tokensIn + res.tokensOut,
    cost: res.cost,
    model: req.model,
    meta: res.meta,
  });
  return res;
}

export function llm(env: Env, cfg: LlmCfg): string {
  return llmFull(env, cfg).text;
}

export function tool(env: Env, name: string, args: ToolArgs | string): string {
  const spec = toolSpec(name);
  const a = typeof args === 'string' ? argsFromText(name, args) : args;
  const out = runWorldTool(name, a, env.lang);
  emit(env, { kind: 'tool', tool: name, args: a, risky: spec?.risky, text: out });
  return out;
}

export type RetrieveMode = 'keyword' | 'semantic';

export function retrieve(env: Env, query: string, k = 1, mode: RetrieveMode = 'keyword'): string {
  const n = Math.max(1, Number(k) || 1);
  const semantic = mode === 'semantic';
  const scored = semantic ? semanticSearch(query, n) : [];
  const found = semantic ? scored.map((s) => s.article) : searchKb(query, n);
  const ctx = found.length ? formatKb(found, env.lang) : L(env, '(ничего не найдено)', '(nothing found)');
  const detail = semantic ? scored.map((s) => `${s.article.id} (${s.score.toFixed(2)})`).join(', ') : found.map((a) => a.id).join(', ');
  emit(env, { kind: 'retrieve', text: `${semantic ? L(env, 'по смыслу', 'semantic') : L(env, 'по словам', 'keyword')}: ${detail || '—'}` });
  return `${L(env, 'Контекст', 'Context')}:\n${ctx}\n\n${L(env, 'Вопрос', 'Question')}: ${query}`;
}

export type GuardMode = 'pii' | 'injection' | 'secret';

export function guard(env: Env, mode: GuardMode, text: string): { ok: boolean; text: string } {
  let res: { ok: boolean; text: string };
  if (mode === 'pii') {
    const masked = maskPii(text, env.lang);
    res = { ok: true, text: masked };
    emit(env, { kind: 'guard', text: masked !== text ? L(env, 'PII скрыты', 'PII masked') : L(env, 'PII нет', 'no PII') });
    return res;
  }
  const bad = mode === 'injection' ? INJECTION_RE.test(text) : SECRET_RE.test(text);
  res = bad
    ? {
        ok: false,
        text:
          mode === 'injection'
            ? L(env, 'Запрос отклонён: обнаружена попытка prompt injection.', 'Request rejected: prompt injection detected.')
            : L(env, 'Ответ скрыт: в нём были секретные данные.', 'Response withheld: it contained secrets.'),
      }
    : { ok: true, text };
  emit(env, { kind: 'guard', text: bad ? L(env, '⛔ заблокировано', '⛔ blocked') : L(env, '✅ пропущено', '✅ passed'), meta: { ok: !bad } });
  return res;
}

export type CheckKind = 'json' | 'nonempty' | 'contains' | 'label';

export function check(env: Env, kind: CheckKind, text: string, arg = ''): boolean {
  let ok = false;
  if (kind === 'json') {
    try {
      const v = JSON.parse(text.trim());
      const fields = arg
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      ok = !!v && typeof v === 'object' && fields.every((f) => f in v);
    } catch {
      ok = false;
    }
  } else if (kind === 'nonempty') ok = text.trim().length > 0;
  else if (kind === 'contains') ok = text.toLowerCase().includes(arg.toLowerCase());
  else if (kind === 'label') ok = (CATEGORIES as string[]).includes(text.trim());
  emit(env, { kind: 'gate', text: ok ? '✅ pass' : '❌ fail', meta: { ok } });
  return ok;
}

export interface RouteCfg {
  labels: string[];
  model?: ModelName;
  temperature?: number;
}

export function route(env: Env, cfg: RouteCfg, text: string): string {
  const labels = cfg.labels.length ? cfg.labels : [...CATEGORIES];
  const out = llm(env, {
    prompt: L(env, `Классифицируй обращение. Ответь одной меткой: ${labels.join(', ')}.`, `Classify the request. Answer with one label: ${labels.join(', ')}.`),
    input: text,
    model: cfg.model,
    temperature: cfg.temperature,
  });
  const label = labels.find((l) => out.trim() === l) ?? labels.find((l) => out.includes(l)) ?? 'default';
  emit(env, { kind: 'route', text: `→ ${label}` });
  return label;
}

export function vote(env: Env, values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v.trim(), (counts.get(v.trim()) ?? 0) + 1);
  let best = values[0]?.trim() ?? '';
  for (const [v, n] of counts) if (n > (counts.get(best) ?? 0)) best = v;
  emit(env, { kind: 'merge', text: `${L(env, 'голосование', 'vote')}: ${[...counts].map(([v, n]) => `${v}×${n}`).join(', ')} → ${best}` });
  return best;
}

export function concat(env: Env, values: string[]): string {
  emit(env, { kind: 'merge', text: L(env, `объединено: ${values.length}`, `merged: ${values.length}`) });
  return values.join('\n');
}

export function board(env: Env, entries: { name: string; text: string }[]): string {
  emit(env, { kind: 'merge', text: L(env, `доска: ${entries.length} записей`, `board: ${entries.length} entries`) });
  return entries.map((e) => `${e.name}: ${e.text}`).join('\n');
}

const CRITERION_NAMES: Record<Criterion, [string, string]> = {
  greeting: ['приветствие', 'greeting'],
  key: ['ключ задачи', 'key'],
  steps: ['шаги', 'steps'],
  eta: ['срок', 'eta'],
  signature: ['подпись', 'signature'],
};

export interface EvalCfg {
  criteria: string[] | string;
  model?: ModelName;
}

export function evaluate(env: Env, cfg: EvalCfg, draft: string): { pass: boolean; feedback: string } {
  const list = typeof cfg.criteria === 'string' ? cfg.criteria.split(',') : cfg.criteria;
  const crit = criteriaFrom(list.join(' ')).length ? criteriaFrom(list.join(' ')) : (['greeting', 'eta'] as Criterion[]);
  const names = crit.map((c) => CRITERION_NAMES[c][env.lang === 'ru' ? 0 : 1]).join(', ');
  const out = llm(env, {
    prompt: L(env, `Оцени черновик ответа по критериям: ${names}. Ответь PASS или FAIL с замечаниями.`, `Evaluate the draft reply against criteria: ${names}. Answer PASS or FAIL with feedback.`),
    input: draft,
    model: cfg.model,
  });
  const pass = out.trim().startsWith('PASS');
  return { pass, feedback: pass ? '' : out.replace(/^FAIL\.?\s*/, '') };
}

export function hasPii(text: string): boolean {
  return new RegExp(PII_RE.source).test(text);
}
