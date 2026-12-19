/**
 * Horario de atención y estado «Abierto ahora». Colombia no tiene horario de verano:
 * la hora de Bogotá es siempre UTC−5, así que el cálculo no depende de la zona del navegador.
 *
 * El horario viene de la sede principal configurada en el panel: varios turnos por día
 * (p. ej. 07:00–15:00 y 18:00–23:00) y fechas especiales (festivos, cierres) que reemplazan
 * el horario semanal ese día.
 */
export type Shift = { open: string; close: string };
/** Turnos de un día. Vacío = cerrado. */
export type DayHours = Shift[];
/** Índice 0 = domingo … 6 = sábado. */
export type WeeklyHours = [DayHours, DayHours, DayHours, DayHours, DayHours, DayHours, DayHours];
/** Fecha concreta (YYYY-MM-DD en Bogotá) con horario propio o cerrada. */
export type SpecialDay = { date: string; closed: boolean; open?: string | null; close?: string | null; note?: string | null };

const BOGOTA_OFFSET_MIN = -5 * 60;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const isOvernight = (s: Shift) => toMinutes(s.close) <= toMinutes(s.open);
const byOpen = (a: Shift, b: Shift) => toMinutes(a.open) - toMinutes(b.open);

/** Fecha YYYY-MM-DD de Bogotá para un instante. */
export function bogotaDate(now: Date = new Date(), addDays = 0): string {
  const local = new Date(now.getTime() + BOGOTA_OFFSET_MIN * 60_000 + addDays * 86_400_000);
  return local.toISOString().slice(0, 10);
}

/** Turnos efectivos de un día: la fecha especial si existe; si no, el horario semanal. */
export function shiftsOn(hours: WeeklyHours, date: string, special: SpecialDay[] = []): DayHours {
  const s = special.find((d) => d.date === date);
  if (s) return s.closed || !s.open || !s.close ? [] : [{ open: s.open, close: s.close }];
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return [...hours[day]].sort(byOpen);
}

export type OpenStatus =
  | { open: true; closesAt: string }
  | { open: false; opensAt: string; opensInDays: number; opensDay: number }
  | { open: false; opensAt: null; opensInDays: null; opensDay: null };

/** Estado en el instante `now`. Soporta cierres después de medianoche (close < open, p. ej. 18:00–02:00). */
export function openStatus(hours: WeeklyHours, now: Date = new Date(), special: SpecialDay[] = []): OpenStatus {
  const local = new Date(now.getTime() + BOGOTA_OFFSET_MIN * 60_000);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const dateAt = (offset: number) => bogotaDate(now, offset);

  // ¿Sigue abierto un turno de ayer que cruza la medianoche?
  for (const s of shiftsOn(hours, dateAt(-1), special)) {
    if (isOvernight(s) && minutes < toMinutes(s.close)) return { open: true, closesAt: s.close };
  }
  const today = shiftsOn(hours, dateAt(0), special);
  for (const s of today) {
    const o = toMinutes(s.open);
    if (minutes >= o && (isOvernight(s) || minutes < toMinutes(s.close))) return { open: true, closesAt: s.close };
  }
  const later = today.find((s) => toMinutes(s.open) > minutes);
  if (later) return { open: false, opensAt: later.open, opensInDays: 0, opensDay: local.getUTCDay() };
  // Hasta dos semanas: alcanza para cierres largos de fin de año.
  for (let i = 1; i <= 14; i++) {
    const first = shiftsOn(hours, dateAt(i), special)[0];
    if (first) return { open: false, opensAt: first.open, opensInDays: i, opensDay: (local.getUTCDay() + i) % 7 };
  }
  return { open: false, opensAt: null, opensInDays: null, opensDay: null };
}

/** "22:00" → "22:00" en español y "10:00 pm" en inglés. */
export function formatTime(hhmm: string, locale: "es" | "en"): string {
  if (locale === "es") return hhmm;
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 || h === 24 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "07:00 – 15:00 · 18:00 – 23:00" (vacío si el día está cerrado). */
export function formatShifts(day: DayHours, locale: "es" | "en"): string {
  return [...day]
    .sort(byOpen)
    .map((s) => `${formatTime(s.open, locale)} – ${formatTime(s.close, locale)}`)
    .join(" · ");
}

/** Agrupa días consecutivos con el mismo horario: [{ from: 1, to: 4, hours }…] empezando el lunes. */
export function groupHours(hours: WeeklyHours): { from: number; to: number; hours: DayHours }[] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { from: number; to: number; hours: DayHours }[] = [];
  const key = (d: DayHours) => JSON.stringify([...d].sort(byOpen));
  for (const d of order) {
    const h = hours[d];
    const last = groups[groups.length - 1];
    if (last && key(last.hours) === key(h)) last.to = d;
    else groups.push({ from: d, to: d, hours: h });
  }
  return groups;
}
