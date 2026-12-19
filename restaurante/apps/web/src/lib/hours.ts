/**
 * Horario de atención y estado «Abierto ahora». Colombia no tiene horario de verano:
 * la hora de Bogotá es siempre UTC−5, así que el cálculo no depende de la zona del navegador.
 */
export type DayHours = { open: string; close: string } | null;
/** Índice 0 = domingo … 6 = sábado. null = cerrado ese día. */
export type WeeklyHours = [DayHours, DayHours, DayHours, DayHours, DayHours, DayHours, DayHours];

const BOGOTA_OFFSET_MIN = -5 * 60;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export type OpenStatus =
  | { open: true; closesAt: string }
  | { open: false; opensAt: string; opensInDays: number; opensDay: number }
  | { open: false; opensAt: null; opensInDays: null; opensDay: null };

/** Estado en el instante `now`. Soporta cierres después de medianoche (close < open, p. ej. 18:00–02:00). */
export function openStatus(hours: WeeklyHours, now: Date = new Date()): OpenStatus {
  const local = new Date(now.getTime() + BOGOTA_OFFSET_MIN * 60_000);
  const day = local.getUTCDay();
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();

  // ¿Sigue abierto el turno de ayer que cruza la medianoche?
  const prev = hours[(day + 6) % 7];
  if (prev && toMinutes(prev.close) < toMinutes(prev.open) && minutes < toMinutes(prev.close)) {
    return { open: true, closesAt: prev.close };
  }
  const today = hours[day];
  if (today) {
    const o = toMinutes(today.open);
    const c = toMinutes(today.close);
    const overnight = c < o;
    if (minutes >= o && (overnight || minutes < c)) return { open: true, closesAt: today.close };
    if (minutes < o) return { open: false, opensAt: today.open, opensInDays: 0, opensDay: day };
  }
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    const h = hours[d];
    if (h) return { open: false, opensAt: h.open, opensInDays: i, opensDay: d };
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

/** Agrupa días consecutivos con el mismo horario: [{ from: 1, to: 4, hours }…] empezando el lunes. */
export function groupHours(hours: WeeklyHours): { from: number; to: number; hours: DayHours }[] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { from: number; to: number; hours: DayHours }[] = [];
  for (const d of order) {
    const h = hours[d];
    const last = groups[groups.length - 1];
    if (last && JSON.stringify(last.hours) === JSON.stringify(h)) last.to = d;
    else groups.push({ from: d, to: d, hours: h });
  }
  return groups;
}
