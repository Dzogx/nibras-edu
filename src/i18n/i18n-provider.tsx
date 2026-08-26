"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { ar } from "./ar";
import { fr } from "./fr";
import { en } from "./en";
import type { Locale } from "./config";

type Dict = Record<string, string>;

const dictionaries: Record<Locale, Dict> = {
  ar: ar as unknown as Dict,
  fr: fr as unknown as Dict,
  en: en as unknown as Dict,
};

interface I18nContextValue {
  locale: Locale;
  dir: "rtl" | "ltr";
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "ar",
  dir: "rtl",
  t: (key) => key,
});

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const dict = dictionaries[locale] ?? ({} as Dict);
      const value = dict[key] ?? (ar as unknown as Dict)[key] ?? key;
      if (!vars) return value;
      return Object.entries(vars).reduce(
        (text, [name, replacement]) => text.replaceAll(`{${name}}`, String(replacement)),
        value,
      );
    },
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, dir: locale === "ar" ? "rtl" : "ltr", t }),
    [locale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
