import type { MetadataRoute } from "next";
import { LOCALES, LOCALE_TAGS } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { SITE_URL } from "@/lib/site";

/** Páginas públicas en ambos idiomas con sus alternativas hreflang. Cada tarea agrega sus rutas (la 9 las revisa). */
const PAGES = ["/", "/reservas", "/nosotros", "/galeria", "/resenas", "/sedes", "/contacto", "/preguntas-frecuentes", "/legal/terminos", "/legal/privacidad", "/legal/habeas-data"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap((path) =>
    LOCALES.map((lang) => ({
      url: `${SITE_URL}${localizePath(path, lang)}`,
      changeFrequency: "weekly" as const,
      priority: path === "/" ? 1 : 0.7,
      alternates: { languages: Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l], `${SITE_URL}${localizePath(path, l)}`])) },
    })),
  );
}
