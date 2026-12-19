/**
 * Utilidades del formulario de reservas: días que se muestran, franjas agrupadas por momento del
 * día y el archivo .ics / enlace de Google Calendar para guardar la reserva.
 */
import { bogotaDate, shiftsOn, type SpecialDay, type WeeklyHours } from "./hours.ts";

export type ReservationOptions = {
  enabled: boolean;
  today: string;
  maxDaysAhead: number;
  maxPartySize: number;
  minNoticeMinutes: number;
  whatsapp: string | null;
  phone: string | null;
  locations: {
    slug: string;
    name: string;
    address: string;
    neighborhood: string | null;
    city: string;
    phone: string | null;
    whatsapp: string | null;
    isMain: boolean;
    hours: WeeklyHours;
    specialDays: SpecialDay[];
    areas: { slug: string; name: string; maxPartySize: number }[];
  }[];
};

export type Availability = {
  date: string;
  closed: boolean;
  note: string | null;
  tooLarge: boolean;
  areas: { slug: string; name: string; maxPartySize: number }[];
  slots: { time: string; areas: string[] }[];
};

export type ReservationView = {
  code: string;
  status: "PENDING" | "CONFIRMED" | "SEATED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  date: string;
  dateLabel: string;
  time: string;
  startsAt: string;
  durationMin: number;
  partySize: number;
  area: { slug: string; name: string } | null;
  location: { slug: string; name: string; address: string; city: string; phone: string | null; whatsapp: string | null };
  name: string;
  email: string;
  phone: string;
  occasion: string | null;
  notes: string | null;
  canModify: boolean;
  token?: string;
  manageUrl?: string;
};

export const OCCASIONS = ["birthday", "anniversary", "business", "date", "celebration", "other"] as const;

/** Los próximos `count` días desde hoy (Bogotá), marcando los que la sede está cerrada. */
export function upcomingDays(hours: WeeklyHours, special: SpecialDay[], count: number, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const date = bogotaDate(now, i);
    const sp = special.find((d) => d.date === date);
    return { date, closed: shiftsOn(hours, date, special).length === 0, note: sp?.note ?? null };
  });
}

export type Moment = "morning" | "afternoon" | "evening";

/** Agrupa las franjas en mañana (antes de 12), tarde (12 a 17) y noche; la madrugada va con la noche. */
export function groupSlots<T extends { time: string }>(slots: T[]): { moment: Moment; slots: T[] }[] {
  const groups: Record<Moment, T[]> = { morning: [], afternoon: [], evening: [] };
  let seenEvening = false;
  for (const s of slots) {
    const h = Number(s.time.slice(0, 2));
    // Después de medianoche las franjas vienen al final de la lista: siguen siendo «noche».
    const moment: Moment = seenEvening && h < 6 ? "evening" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
    if (moment === "evening") seenEvening = true;
    groups[moment].push(s);
  }
  return (["morning", "afternoon", "evening"] as Moment[]).filter((m) => groups[m].length).map((moment) => ({ moment, slots: groups[moment] }));
}

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

type CalendarInput = { code: string; startsAt: string; durationMin: number; title: string; location: string; description: string };

/** Contenido de un archivo .ics (RFC 5545) con la reserva. */
export function buildIcs(r: CalendarInput, now = new Date()): string {
  const start = new Date(r.startsAt);
  const end = new Date(start.getTime() + r.durationMin * 60_000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Casa Lena//Reservas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${r.code}@reservas`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(r.title)}`,
    `LOCATION:${icsText(r.location)}`,
    `DESCRIPTION:${icsText(r.description)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(r.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function googleCalendarUrl(r: CalendarInput): string {
  const start = new Date(r.startsAt);
  const end = new Date(start.getTime() + r.durationMin * 60_000);
  const q = new URLSearchParams({ action: "TEMPLATE", text: r.title, dates: `${icsDate(start)}/${icsDate(end)}`, location: r.location, details: r.description });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** Celular colombiano de 10 dígitos (con o sin +57) o fijo 60X. Igual a la regla de la API. */
export const PHONE_RULE = /^(\+?57)?\s?(3\d{9}|60\d{8})$/;
export const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
