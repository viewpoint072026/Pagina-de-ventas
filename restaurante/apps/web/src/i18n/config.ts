/** Idiomas del sitio. El español va sin prefijo (/menu) y el inglés con /en (/en/menu). */
export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";

/** Cookie que recuerda el idioma elegido con el botón ES/EN (un año). */
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Etiquetas BCP 47 para <html lang>, Open Graph y hreflang. */
export const LOCALE_TAGS: Record<Locale, string> = { es: "es-CO", en: "en" };
export const OG_LOCALES: Record<Locale, string> = { es: "es_CO", en: "en_US" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}
