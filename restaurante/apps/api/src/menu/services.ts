import type { MealService } from "@prisma/client";
import { bogotaDate, bogotaTime, toMinutes } from "../restaurant/time";

/**
 * Horarios del día en que se organiza la carta (hora de Bogotá). Una categoría o un plato sin
 * horarios se sirve todo el día. Las franjas cubren el día completo para que siempre haya un
 * horario «actual»: el menú QR de las mesas abre en él.
 */
export const SERVICE_WINDOWS: { service: MealService; from: string; to: string }[] = [
  { service: "CAFE", from: "05:00", to: "11:30" },
  { service: "ALMUERZO", from: "11:30", to: "17:00" },
  { service: "CENA", from: "17:00", to: "05:00" },
];

/** Horario de la carta que corresponde a un instante. */
export function currentService(at: Date = new Date()): MealService {
  const m = toMinutes(bogotaTime(at));
  for (const w of SERVICE_WINDOWS) {
    const from = toMinutes(w.from);
    const to = toMinutes(w.to);
    if (from < to ? m >= from && m < to : m >= from || m < to) return w.service;
  }
  return "CENA";
}

/** Horarios efectivos de un plato: los suyos o, si no tiene, los de su categoría (vacío = todo el día). */
export function effectiveServices(dish: MealService[], category: MealService[]): MealService[] {
  if (!dish.length) return category;
  if (!category.length) return dish;
  const within = dish.filter((s) => category.includes(s));
  return within.length ? within : category;
}

/**
 * «Agotado hoy» dura hasta las 5:00 de Bogotá del día siguiente de servicio: si se marca de
 * madrugada (antes de las 5:00), vence a las 5:00 de ese mismo día.
 */
export function soldOutUntil(at: Date = new Date()): Date {
  const early = toMinutes(bogotaTime(at)) < toMinutes("05:00");
  return new Date(`${bogotaDate(at, early ? 0 : 1)}T05:00:00-05:00`);
}
