import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, LOCALES, LOCALE_TAGS, type Locale } from "./config";
import { getDictionary } from "./dictionaries";
import { localizePath } from "./routes";

/** Lee el parámetro [lang] de la ruta; cualquier otro valor es un 404. */
export async function resolveLocale(params: Promise<{ lang: string }>): Promise<{ lang: Locale; t: ReturnType<typeof getDictionary> }> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { lang, t: getDictionary(lang) };
}

/** Enlace canónico y alternativas hreflang de una página (ruta interna en español). */
export function alternates(internalPath: string, lang: Locale): Metadata["alternates"] {
  const languages: Record<string, string> = Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l], localizePath(internalPath, l)]));
  languages["x-default"] = localizePath(internalPath, "es");
  return { canonical: localizePath(internalPath, lang), languages };
}
