import { cache } from "react";
import type { Locale } from "@/i18n/config";
import type { DishDetail, MenuData } from "./menu";
import { API_INTERNAL_URL, SITE_REVALIDATE } from "./site-server";

/**
 * La carta se guarda un minuto (ISR), igual que la configuración: los cambios del panel aparecen en
 * el sitio en máximo ese tiempo. Si la API no responde se devuelve null y la página muestra un aviso
 * con teléfono y WhatsApp en lugar de caerse; al volver la API, la página se regenera sola.
 */
async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}${path}`, { next: { revalidate: SITE_REVALIDATE, tags: ["menu"] }, signal: AbortSignal.timeout(5000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    if (process.env.NODE_ENV !== "test") console.warn(`[menu] Sin respuesta de la API en ${path} (${(e as Error).message}).`);
    return null;
  }
}

export const getMenu = cache((lang: Locale) => get<MenuData>(`/menu?lang=${lang}`));

export const getDish = cache((slug: string, lang: Locale) => get<DishDetail>(`/menu/dishes/${encodeURIComponent(slug)}?lang=${lang}`));

export const getDishSlugs = cache(async () => (await get<{ slug: string; updatedAt: string }[]>("/menu/slugs")) ?? []);
