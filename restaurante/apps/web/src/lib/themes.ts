/**
 * Temas visuales de la plantilla. El tema activo sale del «tipo de restaurante» elegido en el panel
 * (/admin/configuracion). Cada tema cambia paleta, tipografía y formas (ver globals.css,
 * [data-theme=…]) y el orden de las secciones del inicio y la acción principal.
 */
export const THEMES = ["casual", "gourmet", "rapida", "cafe"] as const;
export type ThemeKey = (typeof THEMES)[number];

export type HomeSection =
  | "hero"
  | "info" // dirección, horario y «Abierto ahora»
  | "moments" // café, almuerzo y cena
  | "direct" // «pide directo y ahorra»
  | "newsletter"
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
    homeSections: ["hero", "info", "moments", "dishOfMonth", "popular", "direct", "reviews", "events", "gallery", "story", "newsletter", "location"],
    themeColor: "#f6f1e7",
  },
  gourmet: {
    primaryAction: "reserve",
    homeSections: ["hero", "story", "tasting", "dishOfMonth", "reviews", "gallery", "events", "newsletter", "location"],
    themeColor: "#100e0c",
  },
  rapida: {
    primaryAction: "order",
    homeSections: ["hero", "popular", "direct", "menuPreview", "info", "dishOfMonth", "reviews", "newsletter", "location"],
    themeColor: "#ffffff",
  },
  cafe: {
    primaryAction: "order",
    homeSections: ["hero", "info", "moments", "menuPreview", "popular", "gallery", "events", "reviews", "newsletter", "location"],
    themeColor: "#fbf7f0",
  },
};

export function isTheme(v: unknown): v is ThemeKey {
  return typeof v === "string" && (THEMES as readonly string[]).includes(v);
}
