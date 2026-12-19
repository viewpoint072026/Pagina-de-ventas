/**
 * Temas visuales de la plantilla. Cada tema cambia paleta, tipografía y formas (ver globals.css,
 * [data-theme=…]) y, desde la tarea 7, el orden de las secciones del inicio y la acción principal.
 */
export const THEMES = ["casual", "gourmet", "rapida", "cafe"] as const;
export type ThemeKey = (typeof THEMES)[number];

export type HomeSection =
  | "hero"
  | "info" // dirección, horario y «Abierto ahora»
  | "dishOfMonth"
  | "popular"
  | "menuPreview"
  | "tasting"
  | "reviews"
  | "events"
  | "gallery"
  | "story"
  | "location";

export type ThemeConfig = {
  /** Acción que se destaca primero en el encabezado y la barra móvil. */
  primaryAction: "reserve" | "order";
  homeSections: HomeSection[];
  /** Color de la barra del navegador en móviles (meta theme-color). */
  themeColor: string;
};

export const THEME_CONFIG: Record<ThemeKey, ThemeConfig> = {
  casual: {
    primaryAction: "reserve",
    homeSections: ["hero", "info", "dishOfMonth", "popular", "reviews", "events", "gallery", "location"],
    themeColor: "#f6f1e7",
  },
  gourmet: {
    primaryAction: "reserve",
    homeSections: ["hero", "story", "tasting", "reviews", "gallery", "events", "location"],
    themeColor: "#100e0c",
  },
  rapida: {
    primaryAction: "order",
    homeSections: ["hero", "popular", "menuPreview", "info", "reviews", "location"],
    themeColor: "#ffffff",
  },
  cafe: {
    primaryAction: "order",
    homeSections: ["hero", "info", "menuPreview", "popular", "gallery", "events", "reviews", "location"],
    themeColor: "#fbf7f0",
  },
};

export function isTheme(v: unknown): v is ThemeKey {
  return typeof v === "string" && (THEMES as readonly string[]).includes(v);
}

const envTheme = process.env.NEXT_PUBLIC_RESTAURANT_THEME;
/** Tema activo del sitio. */
export const ACTIVE_THEME: ThemeKey = isTheme(envTheme) ? envTheme : "casual";
