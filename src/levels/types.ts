import type { Lang, ModelName, Text } from '../core/types';
import type { Graph, Metrics, NodeType, TraceEvent } from '../engine/types';

export type WidgetKind = 'tokens' | 'nextToken' | 'temperature' | 'context' | 'hallucination' | 'injection' | 'embeddings' | 'evals' | 'overview' | 'tuning' | 'contextEng' | 'skills' | 'longrun';

export interface PromptCfg {
  system: string;
  prompt: string;
  temperature: number;
  model: ModelName;
}

export interface CaseView {
  output: string;
  trace: TraceEvent[];
  metrics: Metrics;
  error?: string;
  lang: Lang;
  input: string;
}

export interface Check {
  label: Text;
  test: (r: CaseView) => boolean;
}

export interface TestCase {
  id: string;
  input: Text;
  /** Многоходовый диалог: предыдущие реплики (вход теста — последняя). */
  turns?: Text[];
  /** Решение «человека» для human-in-the-loop. */
  human?: 'approve' | 'reject';
  checks: Check[];
}

export interface StarRule {
  metric: 'tokens' | 'cost' | 'llmCalls' | 'nodes';
  max: number;
}

/** Значение, зависящее от языка (промпты внутри узлов пишутся на языке игрока). */
export type Localized<T> = T | ((lang: Lang) => T);

export function resolve<T>(v: Localized<T>, lang: Lang): T {
  return typeof v === 'function' ? (v as (l: Lang) => T)(lang) : v;
}

/** Шаг обучающего уровня: отмечается выполненным по состоянию графа. */
export interface TutorialStep {
  id: string;
  title: Text;
  hint: Text;
  done: (graph: Graph, ctx: { ran: boolean; passed: boolean }) => boolean;
}

export interface LevelDef {
  id: string;
  num: number;
  module: number;
  title: Text;
  goal: Text;
  theory: Text;
  hints: Text[];
  /** «Простыми словами»: объяснение для новичка через бытовую аналогию (src/levels/extras.ts). */
  basics?: Text;
  /** «Как это в реальных системах»: практика, цифры, стандарты. */
  practice?: Text;
  /** Источники и что почитать дальше. */
  sources?: { title: Text; url: string }[];
  /** Сюжетная рамка уровня: письмо руководителя, показывается над целью. */
  story?: Text;
  kind: 'widget' | 'prompt' | 'graph';
  widget?: WidgetKind;
  prompt?: { initial: Localized<PromptCfg>; lockTemperature?: boolean };
  graph?: {
    palette: NodeType[];
    initial: Localized<Graph>;
    tools?: string[];
    servers?: string[];
    /** Значения по умолчанию для новых блоков из палитры (например, готовый промпт в обучающем уровне). */
    nodeDefaults?: Localized<Partial<Record<NodeType, Record<string, unknown>>>>;
  };
  tutorial?: TutorialStep[];
  /** Базовое решение для сравнения: после запуска игрок видит его метрики рядом со своими. */
  baseline?: { name: Text; graph: Localized<Graph> };
  /** Принудительные параметры модели (например, «капризная» температура на уровне). */
  force?: { temperature?: number };
  tests?: TestCase[];
  stars?: { two?: StarRule; three?: StarRule };
  /** Эталонное решение (используется в тестах и кнопке «Показать решение»). */
  reference?: { prompt?: Localized<PromptCfg>; graph?: Localized<Graph> };
  /** Заведомо «наивное» решение — тесты проверяют, что без ключевой идеи уровень не пройти. */
  naive?: { prompt?: Localized<PromptCfg>; graph?: Localized<Graph> };
}

export const MODULES: { id: number; title: Text; story: Text }[] = [
  {
    id: 0,
    title: { ru: 'Что такое LLM', en: 'What is an LLM' },
    story: {
      ru: 'Первый день в службе поддержки. Руководитель: «Нам предлагают поставить на обращения языковую модель. Прежде чем ей доверять, давайте поймём, как она устроена».',
      en: 'Your first day at the support desk. Your lead: "We are asked to put a language model on tickets. Before we trust it, let us understand how it works."',
    },
  },
  {
    id: 1,
    title: { ru: 'Промптинг', en: 'Prompting' },
    story: {
      ru: 'Руководитель: «Модель отвечает, но по-разному и не всегда по делу. Научитесь формулировать задачу так, чтобы ответ был предсказуемым».',
      en: 'Your lead: "The model answers, but differently each time and not always on point. Learn to state the task so the answer is predictable."',
    },
  },
  {
    id: 2,
    title: { ru: 'Workflow', en: 'Workflows' },
    story: {
      ru: 'Руководитель: «Одного вызова мало. Обращение нужно проверить, разобрать, отправить нужному исполнителю. Соберите из блоков конвейер».',
      en: 'Your lead: "One call is not enough. A ticket has to be checked, parsed and routed. Build a pipeline from blocks."',
    },
  },
  {
    id: 3,
    title: { ru: 'Одиночный агент', en: 'Single agent' },
    story: {
      ru: 'Руководитель: «Часть обращений требует действий: заглянуть в Jira, найти статью, назначить задачу. Дайте модели инструменты и следите, чтобы она не выдумывала».',
      en: 'Your lead: "Some tickets need actions: check Jira, find an article, assign an issue. Give the model tools and make sure it does not make things up."',
    },
  },
  {
    id: 4,
    title: { ru: 'Качество и безопасность', en: 'Quality & safety' },
    story: {
      ru: 'Руководитель: «Бот пошёл в тестовую эксплуатацию. Вчера кто-то попросил его забыть инструкции. Нужны защита, проверки и измерение качества».',
      en: 'Your lead: "The bot is in a trial run. Yesterday someone asked it to forget its instructions. We need protection, checks and quality measurement."',
    },
  },
  {
    id: 5,
    title: { ru: 'Мультиагентные системы', en: 'Multi-agent systems' },
    story: {
      ru: 'Руководитель: «Поток растёт, обращения стали составными. Одному агенту тесно. Попробуйте команду, но считайте деньги: не каждая задача требует оркестра».',
      en: 'Your lead: "Volume is growing and tickets became compound. One agent is stretched. Try a team, but watch the cost: not every task needs an orchestra."',
    },
  },
  {
    id: 6,
    title: { ru: 'Финал', en: 'Finale' },
    story: {
      ru: 'Руководитель: «Завтра служба открывается для всех сотрудников. Соберите систему, которая выдержит реальный поток».',
      en: 'Your lead: "Tomorrow the desk opens to all employees. Build a system that survives the real stream."',
    },
  },
];
