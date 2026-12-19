import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { FALLBACK_SITE, type SiteData } from "./site";

/** La API vista desde el servidor de Next (en Docker suele ser http://api:4001). */
export const API_INTERNAL_URL = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001").replace(/\/$/, "");

/** Segundos que el sitio guarda la configuración antes de pedirla de nuevo a la API. */
export const SITE_REVALIDATE = 60;

/**
 * Configuración del restaurante para el idioma de la página. Se pide una vez por render (cache)
 * y Next la guarda un minuto: los cambios del panel aparecen en el sitio en máximo ese tiempo.
 * Si la API no responde, se usan los datos de demostración para que el sitio nunca se caiga.
 */
export const getSite = cache(async (lang: Locale): Promise<SiteData> => {
  try {
    const res = await fetch(`${API_INTERNAL_URL}/site?lang=${lang}`, {
      next: { revalidate: SITE_REVALIDATE, tags: ["site"] },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as SiteData;
    return data.locations.length ? data : { ...data, locations: FALLBACK_SITE.locations };
  } catch (e) {
    if (process.env.NODE_ENV !== "test") console.warn(`[site] Sin respuesta de la API (${(e as Error).message}); se usan los datos de demostración.`);
    return FALLBACK_SITE;
  }
});
