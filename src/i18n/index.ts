import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Lang } from '../core/types';
import en from './en.json';
import ru from './ru.json';

export const LANGS: Lang[] = ['ru', 'en'];

type Dict = { [key: string]: string | Dict };

function merge(target: Dict, source: Dict): Dict {
  for (const [k, v] of Object.entries(source)) {
    const cur = target[k];
    if (typeof v === 'object' && typeof cur === 'object') merge(cur, v);
    else target[k] = v;
  }
  return target;
}

/** Переводы по темам лежат в messages/<язык>.<тема>.json и сливаются с основным словарём. */
const parts = import.meta.glob('./messages/*.json', { eager: true, import: 'default' }) as Record<string, Dict>;

export function buildDictionary(lang: Lang): Dict {
  const dict = merge({}, (lang === 'ru' ? ru : en) as Dict);
  for (const [path, data] of Object.entries(parts)) {
    if (new RegExp(`/${lang}\\.[^/]+\\.json$`).test(path)) merge(dict, data);
  }
  return dict;
}

export function initialLang(): Lang {
  try {
    const saved = JSON.parse(localStorage.getItem('agent-builder-progress') ?? '{}')?.state?.lang;
    if (saved === 'ru' || saved === 'en') return saved;
  } catch {
    /* игнорируем повреждённое хранилище */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

void i18n.use(initReactI18next).init({
  resources: { ru: { translation: buildDictionary('ru') }, en: { translation: buildDictionary('en') } },
  lng: initialLang(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
