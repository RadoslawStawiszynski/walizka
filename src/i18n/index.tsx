import { create } from 'zustand';
import type { Dict } from './pl';
import { pl } from './pl';
import { en } from './en';
import type { Lang } from '../domain/types';

const DICTS: Record<Lang, Record<keyof Dict, string>> = { pl, en };

type PluralSuffix = 'one' | 'few' | 'many' | 'other';
/** Keys the caller may pass: plural families are addressed by their base name. */
export type MsgKey = { [K in keyof Dict]: K extends `${infer B}_${PluralSuffix}` ? B : K }[keyof Dict];

export type Params = Record<string, string | number>;

export function translate(lang: Lang, key: MsgKey, params?: Params): string {
  const dict = DICTS[lang];
  let template: string | undefined;
  if (params && typeof params.count === 'number') {
    const rule = new Intl.PluralRules(lang).select(params.count);
    template = dict[`${key}_${rule}` as keyof Dict] ?? dict[`${key}_other` as keyof Dict];
  }
  template ??= dict[key as keyof Dict];
  if (template === undefined) return key;
  return params ? template.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)) : template;
}

export type Translate = (key: MsgKey, params?: Params) => string;

type Theme = 'auto' | 'light' | 'dark';

interface Prefs {
  lang: Lang;
  theme: Theme;
  setLang(l: Lang): void;
  setTheme(t: Theme): void;
}

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('walizka.lang');
    if (saved === 'pl' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'pl';
}

function detectTheme(): Theme {
  try {
    const saved = localStorage.getItem('walizka.theme');
    if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
  } catch {
    /* storage unavailable */
  }
  return 'auto';
}

export const usePrefs = create<Prefs>()((set) => ({
  lang: detectLang(),
  theme: detectTheme(),
  setLang(lang) {
    try {
      localStorage.setItem('walizka.lang', lang);
    } catch {
      /* ignore */
    }
    set({ lang });
  },
  setTheme(theme) {
    try {
      localStorage.setItem('walizka.theme', theme);
    } catch {
      /* ignore */
    }
    set({ theme });
  },
}));

export function useT(): { t: Translate; lang: Lang; locale: string } {
  const lang = usePrefs((s) => s.lang);
  return { t: (key, params) => translate(lang, key, params), lang, locale: lang === 'pl' ? 'pl-PL' : 'en-GB' };
}
