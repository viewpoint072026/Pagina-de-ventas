import { DEFAULT_LOCALE, type Locale } from "./config.ts";

/**
 * Rutas traducidas. Internamente las páginas viven con los nombres en español
 * (app/[lang]/reservas); en inglés la URL pública usa la traducción (/en/reservations)
 * y el middleware la reescribe a la carpeta interna. Los segmentos que no están aquí
 * (slugs de platos, números de pedido) se dejan igual.
 *
 * Al crear una sección nueva, agrega su segmento aquí y sus textos en los diccionarios.
 */
export const SEGMENTS_EN: Record<string, string> = {
  menu: "menu",
  mesa: "table",
  plato: "dish",
  reservas: "reservations",
  gestionar: "manage",
  pedidos: "order",
  pagar: "checkout",
  seguimiento: "tracking",
  eventos: "events",
  "eventos-privados": "private-events",
  nosotros: "about",
  galeria: "gallery",
  resenas: "reviews",
  sedes: "locations",
  contacto: "contact",
  cuenta: "account",
  ingresar: "sign-in",
  registro: "sign-up",
  recuperar: "forgot-password",
  restablecer: "reset-password",
  "mis-reservas": "bookings",
  "mis-pedidos": "orders",
  direcciones: "addresses",
  favoritos: "favorites",
  "mis-datos": "details",
  "tarjetas-regalo": "gift-cards",
  "preguntas-frecuentes": "faq",
  legal: "legal",
  privacidad: "privacy",
  terminos: "terms",
  "habeas-data": "data-protection",
  "guia-de-estilo": "style-guide",
  inscripcion: "registration",
  resultado: "result",
};

const SEGMENTS_ES: Record<string, string> = Object.fromEntries(Object.entries(SEGMENTS_EN).map(([es, en]) => [en, es]));

function splitPath(path: string): { segments: string[]; suffix: string } {
  const m = /^([^?#]*)(.*)$/.exec(path)!;
  return { segments: m[1].split("/").filter(Boolean), suffix: m[2] };
}

/**
 * Convierte una ruta interna (en español, sin idioma) en la URL pública del idioma.
 * localizePath("/reservas", "en") → "/en/reservations"; localizePath("/reservas", "es") → "/reservas".
 */
export function localizePath(internalPath: string, locale: Locale): string {
  const { segments, suffix } = splitPath(internalPath);
  if (locale === DEFAULT_LOCALE) return `/${segments.join("/")}${suffix}`;
  const translated = segments.map((s) => SEGMENTS_EN[s] ?? s);
  return `/${[locale, ...translated].join("/")}${suffix}`;
}

/**
 * Lee una URL pública y devuelve su idioma y la ruta interna.
 * Acepta también la forma interna con /es (así llega usePathname al generar la página en el servidor).
 * "/en/reservations" → { locale: "en", internalPath: "/reservas" }; "/menu" → { locale: "es", internalPath: "/menu" }.
 */
export function parsePublicPath(publicPath: string): { locale: Locale; internalPath: string } {
  const { segments, suffix } = splitPath(publicPath);
  if (segments[0] === "en") {
    const internal = segments.slice(1).map((s) => SEGMENTS_ES[s] ?? s);
    return { locale: "en", internalPath: `/${internal.join("/")}${suffix}` };
  }
  if (segments[0] === DEFAULT_LOCALE) segments.shift();
  return { locale: DEFAULT_LOCALE, internalPath: `/${segments.join("/")}${suffix}` };
}

/** URL de la misma página en otro idioma (para el botón ES/EN y los enlaces hreflang). */
export function switchLocale(publicPath: string, to: Locale): string {
  return localizePath(parsePublicPath(publicPath).internalPath, to);
}
