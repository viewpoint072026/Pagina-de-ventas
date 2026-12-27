"use client";

import { createContext, useContext, useMemo } from "react";
import type { Locale } from "./config";
import type { ClientDictionary } from "./client";
import { localizePath } from "./routes";

type I18n = { lang: Locale; t: ClientDictionary; href: (internalPath: string) => string };

const I18nContext = createContext<I18n | null>(null);

/** Da a los componentes de cliente el idioma actual, sus textos y el generador de enlaces. */
export function I18nProvider({ lang, dict, children }: { lang: Locale; dict: ClientDictionary; children: React.ReactNode }) {
  const value = useMemo<I18n>(() => ({ lang, t: dict, href: (p) => localizePath(p, lang) }), [lang, dict]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n debe usarse dentro de <I18nProvider>");
  return ctx;
}
