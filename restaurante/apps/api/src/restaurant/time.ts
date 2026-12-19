/**
 * Fechas y horas del restaurante. Todo se maneja en hora de Bogotá (UTC−5 fijo, Colombia no
 * cambia de horario). Las horas se guardan como "HH:MM"; las fechas especiales, como día sin hora.
 */
export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const OFFSET_MS = -5 * 3_600_000;

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** "YYYY-MM-DD" de Bogotá para un instante. */
export function bogotaDate(at: Date = new Date(), addDays = 0): string {
  return new Date(at.getTime() + OFFSET_MS + addDays * 86_400_000).toISOString().slice(0, 10);
}

/** Inicio (incluido) y fin (excluido) de un día de Bogotá, en UTC. */
export function bogotaDayRange(ymd: string): { start: Date; end: Date } {
  const start = new Date(`${ymd}T00:00:00-05:00`);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

/** Columna @db.Date ↔ "YYYY-MM-DD". */
export const dateOnly = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
export const ymdOf = (d: Date) => d.toISOString().slice(0, 10);

/** "HH:MM" de Bogotá para un instante. */
export function bogotaTime(at: Date): string {
  return new Date(at.getTime() + OFFSET_MS).toISOString().slice(11, 16);
}

export type Shift = { open: string; close: string };

/**
 * Revisa los turnos de un mismo día: formato válido, apertura distinta del cierre y sin cruces.
 * Un turno con cierre menor que la apertura termina después de medianoche y debe ser el último del día.
 * Devuelve el error en español o null.
 */
export function shiftsError(shifts: Shift[]): string | null {
  for (const s of shifts) {
    if (!HHMM.test(s.open) || !HHMM.test(s.close)) return "Las horas deben tener el formato HH:MM (24 horas)";
    if (s.open === s.close) return "La hora de apertura y la de cierre no pueden ser iguales";
  }
  const sorted = [...shifts].sort((a, b) => toMinutes(a.open) - toMinutes(b.open));
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const overnight = toMinutes(s.close) < toMinutes(s.open);
    if (overnight && i < sorted.length - 1) return "Solo el último turno del día puede terminar después de medianoche";
    const next = sorted[i + 1];
    if (next && toMinutes(next.open) < toMinutes(s.close)) return `Los turnos ${s.open}–${s.close} y ${next.open}–${next.close} se cruzan`;
  }
  return null;
}

/** Fecha y hora legibles en Bogotá para correos: «jueves, 24 de diciembre, 8:00 p. m.». */
export function formatWhen(at: Date, locale: "es" | "en", opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-CO", { timeZone: "America/Bogota", ...opts }).format(at).replace(/\u202f|\u00a0/g, " ");
}

/** Solo la fecha (sin hora) en Bogotá: «24 de diciembre de 2027». */
export const formatDate = (at: Date, locale: "es" | "en") => formatWhen(at, locale, { day: "numeric", month: "long", year: "numeric" });
