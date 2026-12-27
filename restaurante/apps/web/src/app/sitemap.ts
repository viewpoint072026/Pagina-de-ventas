import type { MetadataRoute } from "next";
import { LOCALES, LOCALE_TAGS } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { getDishSlugs } from "@/lib/menu-server";
import { SITE_URL } from "@/lib/site";

/** Páginas públicas en ambos idiomas con sus alternativas hreflang. Cada tarea agrega sus rutas (la 9 las revisa). */
const PAGES = ["/", "/menu", "/reservas", "/pedidos", "/eventos", "/eventos-privados", "/tarjetas-regalo", "/nosotros", "/galeria", "/resenas", "/sedes", "/contacto", "/preguntas-frecuentes", "/legal/terminos", "/legal/privacidad", "/legal/habeas-data"];

/** El sitemap se regenera cada hora para incluir los platos nuevos. */
export const revalidate = 3600;

const entry = (path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap =>
  LOCALES.map((lang) => ({
    url: `${SITE_URL}${localizePath(path, lang)}`,
    ...(lastModified && { lastModified }),
    changeFrequency: "weekly" as const,
    priority,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l], `${SITE_URL}${localizePath(path, l)}`])) },
  }));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const dishes = await getDishSlugs();
  return [
    ...PAGES.flatMap((path) => entry(path, path === "/" ? 1 : 0.8)),
    ...dishes.flatMap((d) => entry(`/plato/${d.slug}`, 0.6, d.updatedAt)),
  ];
}
