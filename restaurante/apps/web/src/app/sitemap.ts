import type { MetadataRoute } from "next";
import { LOCALES } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { alternates } from "@/i18n/server";
import { getEvents } from "@/lib/events-server";
import { getDishSlugs } from "@/lib/menu-server";
import { SITE_URL } from "@/lib/site";
import { getSite } from "@/lib/site-server";

/** Páginas públicas en ambos idiomas con sus alternativas hreflang. Las de módulos apagados no se incluyen. */
const PAGES = ["/", "/menu", "/nosotros", "/galeria", "/resenas", "/sedes", "/contacto", "/preguntas-frecuentes"];
const LEGAL = ["/legal/terminos", "/legal/privacidad", "/legal/habeas-data"];

/** Se regenera cada minuto como la carta: platos y eventos nuevos entran solos, también tras un despliegue sin API. */
export const revalidate = 60;

const entry = (path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap =>
  LOCALES.map((lang) => ({
    url: `${SITE_URL}${localizePath(path, lang)}`,
    ...(lastModified && { lastModified }),
    changeFrequency: "weekly" as const,
    priority,
    alternates: { languages: Object.fromEntries(Object.entries(alternates(path, lang)!.languages!).map(([tag, href]) => [tag, `${SITE_URL}${href}`])) },
  }));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, dishes, events] = await Promise.all([getSite("es"), getDishSlugs(), getEvents("es")]);
  const m = site.modules;
  const pages = [
    ...PAGES,
    ...(m.reservations ? ["/reservas"] : []),
    ...(m.delivery || m.pickup ? ["/pedidos"] : []),
    ...(m.events ? ["/eventos", "/eventos-privados"] : []),
    ...(m.giftCards ? ["/tarjetas-regalo"] : []),
  ];
  return [
    ...pages.flatMap((path) => entry(path, path === "/" ? 1 : 0.8)),
    ...dishes.flatMap((d) => entry(`/plato/${d.slug}`, 0.6, d.updatedAt)),
    ...(m.events ? (events ?? []).filter((e) => e.status === "PUBLISHED").flatMap((e) => entry(`/eventos/${e.slug}`, 0.6)) : []),
    ...LEGAL.flatMap((path) => entry(path, 0.2)),
  ];
}
