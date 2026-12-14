import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'ja';
const KEY = 'loto-intelligence.lang';

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (en: string, ja: string) => string };
const LangContext = createContext<Ctx>({ lang: 'en', setLang: () => {}, t: (en) => en });

function deviceLang(): Lang {
  try {
    return getLocales()[0]?.languageCode === 'ja' ? 'ja' : 'en';
  } catch {
    return 'en';
  }
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(deviceLang());
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => (v === 'en' || v === 'ja') && setLangState(v))
      .catch(() => {});
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(KEY, l).catch(() => {});
  }, []);
  const t = useCallback((en: string, ja: string) => (lang === 'ja' ? ja : en), [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** Japan time, without relying on the phone's time zone or Intl support. */
export function jst(iso: string, withTime = true): string {
  const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  return withTime ? `${date} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} JST` : date;
}
