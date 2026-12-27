import type { Dictionary } from "./dictionaries";

/**
 * Textos que solo usan componentes de servidor: no viajan al navegador. Todas las páginas llevan el
 * diccionario en su HTML, así que cada sección que se quita de ahí aligera el sitio completo.
 * Si un componente de cliente necesita una de estas secciones, TypeScript lo avisa: quítala de la lista.
 */
const SERVER_ONLY = ["meta", "footer", "home", "about", "faq", "legal", "locations", "comingSoon"] as const satisfies (keyof Dictionary)[];

export type ClientDictionary = Omit<Dictionary, (typeof SERVER_ONLY)[number]>;

export function clientDictionary(t: Dictionary): ClientDictionary {
  return Object.fromEntries(Object.entries(t).filter(([k]) => !(SERVER_ONLY as readonly string[]).includes(k))) as ClientDictionary;
}
