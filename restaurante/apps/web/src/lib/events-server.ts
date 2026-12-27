import type { Locale } from "@/i18n/config";
import type { SiteEvent } from "./events";
import { API_INTERNAL_URL } from "./site-server";

/** Segundos que el sitio guarda la agenda: los cupos se refrescan seguido. */
export const EVENTS_REVALIDATE = 30;

/** Agenda pública. null = la API no respondió o los eventos están apagados (404). */
export async function getEvents(lang: Locale): Promise<SiteEvent[] | null> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}/events?lang=${lang}`, { next: { revalidate: EVENTS_REVALIDATE, tags: ["events"] }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return res.status === 404 ? null : [];
    return (await res.json()) as SiteEvent[];
  } catch {
    return [];
  }
}

/** Un evento por su enlace. "missing" = no existe o los eventos están apagados; null = la API no respondió. */
export async function getEvent(slug: string, lang: Locale): Promise<SiteEvent | "missing" | null> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}/events/${encodeURIComponent(slug)}?lang=${lang}`, { next: { revalidate: 15, tags: ["events"] }, signal: AbortSignal.timeout(4000) });
    if (res.status === 404) return "missing";
    if (!res.ok) return null;
    return (await res.json()) as SiteEvent;
  } catch {
    return null;
  }
}

/** Montos y medios de pago de las tarjetas de regalo. */
export type GiftCardOptions = { amounts: number[]; min: number; max: number; validDays: number; paymentMethods: import("./events").PaymentOption[] };

export async function getGiftCardOptions(): Promise<GiftCardOptions | "missing" | null> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}/gift-cards/options`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) });
    if (res.status === 404) return "missing";
    if (!res.ok) return null;
    return (await res.json()) as GiftCardOptions;
  } catch {
    return null;
  }
}
