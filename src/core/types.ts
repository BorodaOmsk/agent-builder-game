import type { NoticeItem } from './features';

export type Lang = 'ru' | 'en';
export interface L10n {
  ru: string;
  en: string;
}
export type Text = string | L10n;

export function tr(text: Text, lang: Lang): string {
  return typeof text === 'string' ? text : text[lang];
}

export type ModelName = 'small' | 'large';

export interface ModelSpec {
  /** Стоимость в кредитах за 1 токен. */
  price: number;
  /** Размер контекстного окна в токенах. */
  context: number;
}

export const MODELS: Record<ModelName, ModelSpec> = {
  small: { price: 0.01, context: 160 },
  large: { price: 0.1, context: 260 },
};

export interface LLMRequest {
  system?: string;
  /** Шаблон инструкции. Может содержать {{input}}. */
  prompt: string;
  /** Данные (например, текст обращения). Подставляются в {{input}} или дописываются в конец. */
  input?: string;
  temperature?: number;
  model?: ModelName;
  /** Язык разговора с клиентом: модель отвечает на нём, даже если промпт написан на другом языке. */
  lang?: Lang;
}

export type Skill =
  | 'classify'
  | 'priority'
  | 'extract'
  | 'reply'
  | 'summarize'
  | 'answer'
  | 'math'
  | 'evaluate'
  | 'judge'
  | 'plan'
  | 'chat';

export interface LLMMeta {
  skill: Skill;
  hallucinated?: boolean;
  followedInjection?: boolean;
  truncated?: boolean;
  noisy?: boolean;
  /** Что модель заметила в промпте (для панели «что заметила модель»). */
  notice?: NoticeItem[];
  lang?: Lang;
}

export interface LLMResponse {
  text: string;
  tokensIn: number;
  tokensOut: number;
  cost: number;
  meta: LLMMeta;
}
