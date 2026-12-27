import type { Metadata } from "next";
import { LOCALES, OG_LOCALES, type Locale } from "@/i18n/config";
import { alternates } from "@/i18n/server";
import { SHARE_IMAGE } from "./images";
import { getSite } from "./site-server";

type PageSeo = {
  /** Ruta interna en español, sin idioma. */
  path: string;
  title: string;
  description: string;
  /** Foto al compartir; sin ella se usa la del restaurante. */
  image?: { url: string; alt: string } | null;
  /** Título completo, sin agregar el nombre del restaurante (el inicio ya lo trae). */
  absolute?: boolean;
};

/**
 * Metadatos de una página que se indexa: título, descripción, enlace canónico, hreflang y vista
 * previa al compartir. Next no combina `openGraph` entre layout y página (gana el de la página),
 * así que aquí va completo.
 */
export async function pageMetadata(lang: Locale, { path, title, description, image, absolute }: PageSeo): Promise<Metadata> {
  const site = await getSite(lang);
  const fullTitle = absolute ? title : `${title} · ${site.name}`;
  const links = alternates(path, lang);
  const photo = image ?? { url: SHARE_IMAGE, alt: site.name };
  return {
    title: { absolute: fullTitle },
    description,
    alternates: links,
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: OG_LOCALES[lang],
      alternateLocale: LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALES[l]),
      url: links?.canonical as string,
      title: fullTitle,
      description,
      images: [photo],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [photo] },
  };
}
