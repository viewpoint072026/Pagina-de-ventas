/**
 * Horario de pedidos (funciones puras, sin base de datos).
 *
 * Reglas:
 * - «Lo antes posible» se ofrece mientras la sede está abierta y falten al menos LAST_ORDER_MIN para cerrar.
 * - Un pedido programado elige una hora de entrega o recogida cada SLOT_MINUTES, desde OPENING_PREP_MIN
 *   después de abrir hasta el cierre, y con el tiempo de preparación (o del domicilio) por delante.
 * - Un turno que cierra después de medianoche pertenece a la fecha en que abrió.
 */
import { bogotaDate, bogotaDayRange, bogotaTime, toMinutes } from "../restaurant/time";
import type { DayHours } from "../reservations/availability";

export const SLOT_MINUTES = 30;
export const OPENING_PREP_MIN = 30;
export const LAST_ORDER_MIN = 20;
export const PICKUP_MINUTES = 25;
export const DAYS_AHEAD = 7;

export type Window = { open: Date; close: Date };

export function windowsOf(ymd: string, hours: DayHours): Window[] {
  if (hours.closed) return [];
  const start = bogotaDayRange(ymd).start.getTime();
  return hours.shifts.map((s) => {
    const open = toMinutes(s.open);
    const close = toMinutes(s.close);
    return { open: new Date(start + open * 60_000), close: new Date(start + (close <= open ? close + 1440 : close) * 60_000) };
  });
}

export type OrderSlots = {
  /** Se puede pedir para ya. */
  asap: boolean;
  /** Minutos estimados de un pedido para ya. */
  minutes: number;
  days: { date: string; slots: { at: string; time: string }[] }[];
};

/** Horas disponibles desde hoy. `hoursOn` da el horario de cada fecha (ya con festivos y cierres). */
export function orderSlots(hoursOn: (ymd: string) => DayHours, leadMinutes: number, now: Date): OrderSlots {
  const step = SLOT_MINUTES * 60_000;
  const earliest = now.getTime() + leadMinutes * 60_000;
  let asap = false;
  const days: OrderSlots["days"] = [];
  // Desde ayer: su último turno puede seguir abierto después de medianoche.
  for (let offset = -1; offset < DAYS_AHEAD; offset++) {
    const date = bogotaDate(now, offset);
    const slots: { at: string; time: string }[] = [];
    for (const w of windowsOf(date, hoursOn(date))) {
      if (now >= w.open && now.getTime() <= w.close.getTime() - LAST_ORDER_MIN * 60_000) asap = true;
      for (let t = Math.ceil((w.open.getTime() + OPENING_PREP_MIN * 60_000) / step) * step; t <= w.close.getTime(); t += step) {
        if (t >= earliest) slots.push({ at: new Date(t).toISOString(), time: bogotaTime(new Date(t)) });
      }
    }
    if (slots.length) days.push({ date, slots });
  }
  return { asap, minutes: leadMinutes, days };
}
