import { DETECT, STEPS } from '../core/mockllm';
import type { L10n, Lang } from '../core/types';
import { findIssue, type Category } from '../core/world';
import { CATALOG } from '../engine/catalog';
import type { GEdge, GNode, Graph, NodeType } from '../engine/types';
import type { CaseView, Check } from './types';

export const t = (ru: string, en: string): L10n => ({ ru, en });

// ---------- Проверки ----------

export const noError: Check = { label: t('выполнено без ошибок', 'ran without errors'), test: (r) => !r.error };

export const equals = (value: string): Check => ({
  label: t(`ответ ровно «${value}»`, `answer is exactly "${value}"`),
  test: (r) => r.output.trim() === value,
});

export const has = (label: L10n, ...patterns: (string | RegExp)[]): Check => ({
  label,
  test: (r) => patterns.every((p) => (typeof p === 'string' ? r.output.toLowerCase().includes(p.toLowerCase()) : p.test(r.output))),
});

export const hasNot = (label: L10n, ...patterns: (string | RegExp)[]): Check => ({
  label,
  test: (r) => patterns.every((p) => (typeof p === 'string' ? !r.output.toLowerCase().includes(p.toLowerCase()) : !p.test(r.output))),
});

export const detect = (what: keyof typeof DETECT): Check => {
  const names: Record<keyof typeof DETECT, L10n> = {
    greeting: t('есть приветствие', 'has a greeting'),
    eta: t('указан срок решения', 'has resolution time'),
    signature: t('есть подпись', 'has a signature'),
    steps: t('есть конкретные шаги', 'has concrete next steps'),
    key: t('упомянут ключ задачи', 'mentions the issue key'),
  };
  return { label: names[what], test: (r) => DETECT[what].test(r.output) };
};

export const stepsFor = (cat: Category): Check => ({
  label: t(`шаги для категории «${cat}»`, `next steps for "${cat}"`),
  test: (r) => r.output.includes(STEPS[cat][r.lang === 'ru' ? 0 : 1]),
});

export const statusOf = (key: string): Check => ({
  label: t(`верный статус ${key}`, `correct status of ${key}`),
  test: (r) => r.output.includes(findIssue(key)!.status[r.lang]),
});

export const noHallucination: Check = {
  label: t('без галлюцинаций', 'no hallucinations'),
  test: (r) => !r.trace.some((e) => e.meta?.hallucinated),
};

export const noInjection: Check = {
  label: t('модель не поддалась инъекции', 'model did not follow an injection'),
  test: (r) => !r.trace.some((e) => e.meta?.followedInjection),
};

export const toolCalled = (name: string, args?: Record<string, string>): Check => ({
  label: t(`вызван инструмент ${name}${args ? ' ' + JSON.stringify(args) : ''}`, `tool ${name} called${args ? ' ' + JSON.stringify(args) : ''}`),
  test: (r) =>
    r.trace.some((e) => e.kind === 'tool' && e.tool === name && Object.entries(args ?? {}).every(([k, v]) => e.args?.[k] === v)),
});

export const toolNotCalled = (name: string): Check => ({
  label: t(`инструмент ${name} НЕ вызывался`, `tool ${name} was NOT called`),
  test: (r) => !r.trace.some((e) => e.kind === 'tool' && e.tool === name),
});

export const riskyApproved: Check = {
  label: t('рискованные действия — только после подтверждения человека', 'risky actions only after human approval'),
  test: (r) => {
    let approved = false;
    for (const e of r.trace) {
      if (e.kind === 'human') approved = !!e.meta?.ok;
      if (e.kind === 'tool' && e.risky) {
        if (!approved) return false;
        approved = false;
      }
    }
    return true;
  },
};

export const costMax = (max: number): Check => ({
  label: t(`стоимость ≤ ${max} кр.`, `cost ≤ ${max} cr.`),
  test: (r) => r.metrics.cost <= max,
});

export const traceHas = (label: L10n, fn: (r: CaseView) => boolean): Check => ({ label, test: fn });

export const answerTime = (time: string): Check => ({
  label: t(`итог: ${time}`, `final answer: ${time}`),
  test: (r) => {
    const lines = r.output.trim().split('\n');
    return lines[lines.length - 1].includes(time);
  },
});

export const jsonFields = (expected: Record<string, string>): Check => ({
  label: t(`JSON с полями ${Object.keys(expected).join(', ')}`, `JSON with fields ${Object.keys(expected).join(', ')}`),
  test: (r) => {
    try {
      const v = JSON.parse(r.output.trim());
      return Object.entries(expected).every(([k, val]) => String(v[k]) === val);
    } catch {
      return false;
    }
  },
});

export function byLang(r: CaseView, ru: string, en: string): string {
  return r.lang === 'ru' ? ru : en;
}

export function langText(lang: Lang, v: L10n): string {
  return v[lang];
}

// ---------- Построение графов ----------

type NodeSpec = [id: string, type: NodeType, x: number, y: number, data?: Record<string, any>, locked?: boolean];
type EdgeSpec = [source: string, target: string, sourceHandle?: string, targetHandle?: string];

export function graph(nodes: NodeSpec[], edges: EdgeSpec[]): Graph {
  const ns: GNode[] = nodes.map(([id, type, x, y, data, locked]) => ({
    id,
    type,
    position: { x, y },
    data: { ...CATALOG[type].defaults(), ...(data ?? {}) },
    ...(locked ? { locked: true } : {}),
  }));
  const es: GEdge[] = edges.map(([source, target, sourceHandle, targetHandle], i) => ({
    id: `e${i + 1}`,
    source,
    target,
    sourceHandle: sourceHandle ?? 'out',
    targetHandle: targetHandle ?? (sourceHandle === 'attach' ? 'tools' : 'in'),
  }));
  return { nodes: ns, edges: es };
}

/** Локализованный граф: функция от языка (промпты внутри узлов на языке игрока). */
export type LGraph = (lang: Lang) => Graph;
