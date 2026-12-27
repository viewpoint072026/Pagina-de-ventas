/** Cálculos del pedido (funciones puras): opciones del plato, domicilio, cupón, propina y total. */
import type { Coupon, OrderType } from "@prisma/client";

export type PickedModifier = { group: string; groupEn: string | null; option: string; optionEn: string | null; priceDelta: number };
type Group = {
  name: string;
  nameEn: string | null;
  minSelect: number;
  maxSelect: number;
  options: { id: string; name: string; nameEn: string | null; priceDelta: number }[];
};

/** Resuelve las opciones elegidas. `invalid` = una opción ya no existe o no se cumple el mínimo o el máximo de un grupo. */
export function pickModifiers(groups: Group[], optionIds: string[]): { modifiers: PickedModifier[]; extra: number; invalid: boolean } {
  const wanted = new Set(optionIds);
  const modifiers: PickedModifier[] = [];
  let invalid = wanted.size !== optionIds.length;
  for (const g of groups) {
    const picked = g.options.filter((o) => wanted.has(o.id));
    if (picked.length < g.minSelect || picked.length > g.maxSelect) invalid = true;
    for (const o of picked) {
      wanted.delete(o.id);
      modifiers.push({ group: g.name, groupEn: g.nameEn, option: o.name, optionEn: o.nameEn, priceDelta: o.priceDelta });
    }
  }
  if (wanted.size) invalid = true;
  return { modifiers, extra: modifiers.reduce((n, m) => n + m.priceDelta, 0), invalid };
}

export const deliveryFeeFor = (zone: { fee: number; freeFrom: number | null }, subtotal: number) => (zone.freeFrom != null && subtotal >= zone.freeFrom ? 0 : zone.fee);

export type CouponIssue = "inactive" | "type" | "min" | "used";

export function couponIssue(c: Pick<Coupon, "active" | "startsAt" | "endsAt" | "orderType" | "type" | "minSubtotal" | "maxUses" | "usedCount">, type: OrderType, subtotal: number, now: Date): CouponIssue | null {
  if (!c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt <= now)) return "inactive";
  if ((c.orderType && c.orderType !== type) || (c.type === "FREE_DELIVERY" && type !== "DELIVERY")) return "type";
  if (c.maxUses != null && c.usedCount >= c.maxUses) return "used";
  if (subtotal < c.minSubtotal) return "min";
  return null;
}

/** El porcentaje y el valor fijo descuentan de los platos; «domicilio gratis» descuenta el domicilio. */
export function couponDiscount(c: Pick<Coupon, "type" | "value">, subtotal: number, deliveryFee: number) {
  if (c.type === "FREE_DELIVERY") return deliveryFee;
  if (c.type === "PERCENT") return Math.floor((subtotal * c.value) / 100);
  return Math.min(c.value, subtotal);
}

/** Propina en pesos: el valor escrito o el porcentaje de los platos, redondeado a la centena. */
export const tipFor = (subtotal: number, opts: { tip?: number | null; tipPercent?: number | null }) =>
  opts.tip != null ? opts.tip : Math.round((subtotal * (opts.tipPercent ?? 0)) / 100 / 100) * 100;
