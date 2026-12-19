/**
 * Motor de disponibilidad de reservas (funciones puras, sin base de datos).
 *
 * Reglas:
 * - Las franjas salen del horario de la sede para esa fecha (una fecha especial reemplaza el horario
 *   semanal) cada SLOT_MINUTES, desde la apertura hasta LAST_SEATING_MIN antes del cierre.
 * - Cada zona (salón, terraza, barra) recibe como máximo `capacity` personas a la vez: una reserva ocupa
 *   su zona desde la llegada hasta que termina su duración, así que una mesa de las 19:00 también
 *   cuenta para las franjas de las 19:30 y las 20:00.
 * - Un grupo mayor que el `maxPartySize` de la zona no se puede sentar en ella.
 * - No se reserva con menos de MIN_NOTICE_MIN de anticipación ni a más de MAX_DAYS_AHEAD días.
 */
import { toMinutes, type Shift } from "../restaurant/time";

export const SLOT_MINUTES = 30;
export const LAST_SEATING_MIN = 60;
export const MIN_NOTICE_MIN = 60;
export const MAX_DAYS_AHEAD = 60;
export const MAX_PARTY_ONLINE = 12;

/** Estados que ocupan mesa (los cancelados y los que no llegaron la liberan). */
export const HOLDS_TABLE = ["PENDING", "CONFIRMED", "SEATED"] as const;

/** Tiempo estimado de mesa según el tamaño del grupo. */
export const durationFor = (partySize: number) => (partySize <= 2 ? 90 : partySize <= 6 ? 120 : 150);

export type AreaCap = { id: string; capacity: number; maxPartySize: number; active: boolean };
export type Booking = { areaId: string | null; startsAt: Date; durationMin: number; partySize: number };
export type DayHours = { closed: boolean; shifts: Shift[]; note?: string | null };

/** Horario que rige una fecha: la fecha especial si existe; si no, el turno semanal del día. */
export function hoursFor(
  ymd: string,
  weekly: Shift[][],
  special?: { closed: boolean; open: string | null; close: string | null; note?: string | null } | null,
): DayHours {
  if (special) {
    if (special.closed || !special.open || !special.close) return { closed: true, shifts: [], note: special.note ?? null };
    return { closed: false, shifts: [{ open: special.open, close: special.close }], note: special.note ?? null };
  }
  const dow = new Date(`${ymd}T12:00:00Z`).getUTCDay();
  const shifts = weekly[dow] ?? [];
  return { closed: shifts.length === 0, shifts };
}

/**
 * Minutos desde la medianoche del día en que se puede llegar. Un turno que cierra después de
 * medianoche da franjas con valores ≥ 1440 (siguen siendo de la fecha pedida).
 */
export function slotMinutes(shifts: Shift[]): number[] {
  const out = new Set<number>();
  for (const s of shifts) {
    const open = toMinutes(s.open);
    let close = toMinutes(s.close);
    if (close <= open) close += 1440;
    const first = Math.ceil(open / SLOT_MINUTES) * SLOT_MINUTES;
    for (let m = first; m <= close - LAST_SEATING_MIN; m += SLOT_MINUTES) out.add(m);
  }
  return [...out].sort((a, b) => a - b);
}

export const minutesToHHMM = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Personas sentadas en la zona durante [start, start + duración). */
export function occupied(areaId: string, start: Date, durationMin: number, bookings: Booking[]): number {
  const s = start.getTime();
  const e = s + durationMin * 60_000;
  let n = 0;
  for (const b of bookings) {
    if (b.areaId !== areaId) continue;
    const bs = b.startsAt.getTime();
    const be = bs + b.durationMin * 60_000;
    if (bs < e && s < be) n += b.partySize;
  }
  return n;
}

/**
 * ¿Cabe el grupo en la zona a esa hora? Se revisa el peor momento de la estadía (cada franja que
 * cubre), porque las reservas que llegan después también ocupan sillas.
 */
export function fits(area: AreaCap, start: Date, partySize: number, bookings: Booking[]): boolean {
  if (!area.active || partySize > area.maxPartySize) return false;
  const duration = durationFor(partySize);
  for (let off = 0; off < duration; off += SLOT_MINUTES) {
    const at = new Date(start.getTime() + off * 60_000);
    if (occupied(area.id, at, SLOT_MINUTES, bookings) + partySize > area.capacity) return false;
  }
  return true;
}

export type Slot = { time: string; minutes: number; startsAt: Date; areaIds: string[] };

/** Franjas del día con las zonas en que cabe el grupo; se omiten las que ya pasaron o están muy cerca. */
export function daySlots(opts: {
  dayStart: Date;
  hours: DayHours;
  areas: AreaCap[];
  bookings: Booking[];
  partySize: number;
  now: Date;
  /** El panel puede ver franjas pasadas o sin anticipación mínima. */
  ignoreNotice?: boolean;
}): Slot[] {
  if (opts.hours.closed) return [];
  const earliest = opts.ignoreNotice ? -Infinity : opts.now.getTime() + MIN_NOTICE_MIN * 60_000;
  return slotMinutes(opts.hours.shifts)
    .map((minutes) => {
      const startsAt = new Date(opts.dayStart.getTime() + minutes * 60_000);
      const areaIds = startsAt.getTime() < earliest ? [] : opts.areas.filter((a) => fits(a, startsAt, opts.partySize, opts.bookings)).map((a) => a.id);
      return { time: minutesToHHMM(minutes), minutes, startsAt, areaIds };
    })
    .filter((s) => opts.ignoreNotice || s.startsAt.getTime() >= earliest);
}

/** Ocupación de cada zona por franja (para el panel): personas sentadas y capacidad. */
export function occupancy(opts: { dayStart: Date; hours: DayHours; areas: AreaCap[]; bookings: Booking[] }) {
  return slotMinutes(opts.hours.shifts).map((minutes) => {
    const at = new Date(opts.dayStart.getTime() + minutes * 60_000);
    return {
      time: minutesToHHMM(minutes),
      areas: opts.areas.map((a) => ({ areaId: a.id, seated: occupied(a.id, at, SLOT_MINUTES, opts.bookings), capacity: a.capacity })),
    };
  });
}
