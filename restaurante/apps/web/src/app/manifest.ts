import type { MetadataRoute } from "next";
import { getSite } from "@/lib/site-server";
import { THEME_CONFIG } from "@/lib/themes";

/** Nombre, color e ícono cuando alguien agrega el sitio a la pantalla de inicio del celular. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const site = await getSite("es");
  const color = THEME_CONFIG[site.theme].themeColor;
  return {
    name: site.name,
    short_name: site.name,
    description: site.description || site.tagline,
    lang: "es-CO",
    start_url: "/",
    display: "browser",
    background_color: color,
    theme_color: color,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
