import type { Locale } from "./config";
import es from "./dictionaries/es.json";
import en from "./dictionaries/en.json";

/** Textos fijos del sitio. El español es la referencia: el inglés debe tener las mismas claves. */
export type Dictionary = typeof es;

const DICTIONARIES: Record<Locale, Dictionary> = { es, en };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Reemplaza {clave} por su valor: fill("Cierra a las {time}", { time: "10:00" }). */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);
}
