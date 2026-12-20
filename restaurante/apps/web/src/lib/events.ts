import type { Locale } from "@/i18n/config";

export type PaymentMethod = "WOMPI" | "MERCADOPAGO" | "PAYU" | "COD";
export type PaymentOption = { method: PaymentMethod; label: string; description: string; online: boolean; available: boolean; maxTotal: number | null };
/** Lo que el navegador hace para pagar: ir a la pasarela, enviar un formulario (PayU) o nada. */
export type PaymentAction = { type: "redirect"; url: string } | { type: "form"; url: string; fields: Record<string, string> } | { type: "none" };

export type EventLocation = { name: string; address: string; city: string; slug: string } | null;

/** Evento tal como lo entrega la API (GET /events y /events/:slug), ya traducido. */
export type SiteEvent = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  image: string | null;
  startsAt: string;
  endsAt: string;
  price: number;
  capacity: number | null;
  seatsLeft: number | null;
  status: "PUBLISHED" | "CANCELLED";
  open: boolean;
  location: EventLocation;
  paymentMethods?: PaymentOption[];
};

export type Registration = {
  code: string;
  name: string;
  email: string;
  seats: number;
  total: number;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED";
  paymentMethod: PaymentMethod | null;
  paid: boolean;
  holdExpired: boolean;
  canCancel: boolean;
  event: { slug: string; title: string; image: string | null; startsAt: string; endsAt: string; status: string; location: EventLocation };
};

/** Máximo de cupos por inscripción (lo mismo valida la API). */
export const MAX_SEATS = 10;

const TAGS: Record<Locale, string> = { es: "es-CO", en: "en-US" };

/** Fecha y hora de Bogotá en el idioma de la página. */
export function eventDate(iso: string, lang: Locale, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat(TAGS[lang], { timeZone: "America/Bogota", ...opts }).format(new Date(iso)).replace(/\u202f|\u00a0/g, " ");
}
export const eventTime = (iso: string, lang: Locale) => eventDate(iso, lang, { hour: "numeric", minute: "2-digit" });

/** "2026-12" de Bogotá: para agrupar por mes. */
export const monthKey = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3_600_000).toISOString().slice(0, 7);
export function monthLabel(key: string, lang: Locale) {
  const label = new Intl.DateTimeFormat(TAGS[lang], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-15T12:00:00Z`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Enlace para agregar el evento a Google Calendar (sin llaves ni archivos). */
export function googleCalendarHref(e: Pick<SiteEvent, "title" | "summary" | "startsAt" | "endsAt" | "location">, restaurant: string) {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${e.title} · ${restaurant}`,
    dates: `${fmt(e.startsAt)}/${fmt(e.endsAt)}`,
    details: e.summary,
    location: e.location ? `${e.location.name}, ${e.location.address}, ${e.location.city}` : restaurant,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Ejecuta la acción de pago: redirige o arma y envía el formulario de PayU. */
export function runPaymentAction(action: PaymentAction) {
  if (action.type === "redirect") {
    window.location.assign(action.url);
    return true;
  }
  if (action.type === "form") {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = action.url;
    for (const [name, value] of Object.entries(action.fields)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
    return true;
  }
  return false;
}
