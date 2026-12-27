import { cache } from "react";
import type { Locale } from "@/i18n/config";
import type { DishTagKey } from "@/components/ui/DishTag";
import { API_INTERNAL_URL, SITE_REVALIDATE } from "./site-server";

/**
 * Contenido de marca (tarea 7): inicio, equipo, galería y reseñas. Viene de la API (/content/…),
 * se guarda un minuto como la configuración y, si la API no responde, las páginas se pintan sin
 * esas secciones en lugar de caerse.
 */

export type DishCard = {
  slug: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  tags: ("VEGETARIANO" | "VEGANO" | "SIN_GLUTEN" | "PICANTE" | "NUEVO" | "MAS_PEDIDO")[];
  soldOut: boolean;
  category: { slug: string; name: string };
};

export type Review = {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  body: string;
  locale: string;
  source: "SITE" | "GOOGLE";
  reply: string | null;
  createdAt: string;
};

export type ReviewStats = { average: number; count: number; distribution: Record<"1" | "2" | "3" | "4" | "5", number> };

export type GalleryImage = { id: string; url: string; alt: string; category: "COMIDA" | "LUGAR" | "EVENTOS" };
export type TeamMember = { id: string; name: string; role: string; bio: string; photo: string | null };
export type EventCard = { slug: string; title: string; summary: string; image: string | null; startsAt: string; endsAt: string; price: number; location: string | null };
export type Tasting = {
  slug: string;
  name: string;
  description: string;
  price: number;
  pairingPrice: number | null;
  courses: { position: number; name: string; description: string; pairing: string | null }[];
};

export type HomeContent = {
  dishOfMonth: DishCard | null;
  popular: DishCard[];
  menuPreview: { slug: string; name: string; dishes: DishCard[] }[];
  tasting: Tasting | null;
  reviews: ReviewStats & { items: Review[] };
  events: EventCard[];
  gallery: GalleryImage[];
  team: TeamMember[];
};

export type ReviewPage = ReviewStats & { total: number; page: number; pages: number; items: Review[] };

const EMPTY_STATS: ReviewStats = { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
export const EMPTY_HOME: HomeContent = { dishOfMonth: null, popular: [], menuPreview: [], tasting: null, reviews: { ...EMPTY_STATS, items: [] }, events: [], gallery: [], team: [] };

async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}${path}`, { next: { revalidate: SITE_REVALIDATE, tags: ["content"] }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    if (process.env.NODE_ENV !== "test") console.warn(`[content] Sin respuesta de la API en ${path} (${(e as Error).message}).`);
    return fallback;
  }
}

export const getHome = cache((lang: Locale) => getJson<HomeContent>(`/content/home?lang=${lang}`, EMPTY_HOME));
export const getTeam = cache((lang: Locale) => getJson<TeamMember[]>(`/content/team?lang=${lang}`, []));
export const getGallery = cache((lang: Locale) => getJson<GalleryImage[]>(`/content/gallery?lang=${lang}`, []));
export const getReviews = (page: number, rating?: number) =>
  getJson<ReviewPage>(`/content/reviews?page=${page}${rating ? `&rating=${rating}` : ""}`, { ...EMPTY_STATS, total: 0, page: 1, pages: 1, items: [] });

/** Etiquetas de la API (enum de Prisma) → claves del diccionario. */
export const TAG_KEYS: Record<DishCard["tags"][number], DishTagKey> = {
  VEGETARIANO: "vegetarian",
  VEGANO: "vegan",
  SIN_GLUTEN: "glutenFree",
  PICANTE: "spicy",
  NUEVO: "new",
  MAS_PEDIDO: "popular",
};

/** Número con coma decimal en español: 4,7. */
export const formatRating = (n: number, lang: Locale) => n.toLocaleString(lang === "en" ? "en-US" : "es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Fecha de evento o reseña en el idioma de la página, hora de Bogotá. */
export function formatDate(iso: string, lang: Locale, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { timeZone: "America/Bogota", ...opts }).format(new Date(iso));
}

/** Mapa embebido de OpenStreetMap (sin llave de API) centrado en la sede. */
export function osmEmbed(lat: number, lon: number, delta = 0.006) {
  const bbox = [lon - delta, lat - delta * 0.6, lon + delta, lat + delta * 0.6].map((n) => n.toFixed(5)).join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`;
}
