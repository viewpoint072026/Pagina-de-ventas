import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import type { Collection, Paged, ProductCard } from "@/lib/types";

const API = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export const revalidate = 3600;

async function get<T>(path: string, fallback: T): Promise<T> {
  try {
    const r = await fetch(`${API}${path}`, { next: { revalidate: 3600 } });
    return r.ok ? ((await r.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics = ["", "/tienda", "/colecciones", "/tienda?genero=mujer", "/tienda?genero=hombre", "/ayuda/preguntas-frecuentes", "/ayuda/cambios-y-devoluciones", "/contacto", "/legal/terminos", "/legal/privacidad"];
  const products: ProductCard[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await get<Paged<ProductCard>>(`/catalog/products?porPagina=60&pagina=${page}`, { items: [], total: 0, page, perPage: 60, pages: 0 });
    products.push(...r.items);
    if (page >= r.pages) break;
  }
  const cols = await get<Collection[]>("/catalog/collections", []);
  return [
    ...statics.map((p) => ({ url: `${SITE.url}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7 })),
    ...cols.map((c) => ({ url: `${SITE.url}/colecciones/${c.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...products.map((p) => ({ url: `${SITE.url}/producto/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
