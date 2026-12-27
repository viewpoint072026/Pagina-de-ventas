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
type GroupWithDefaults = Omit<Group, "options"> & { options: (Group["options"][number] & { isDefault: boolean })[] };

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

/**
 * Busca en la carta de hoy las opciones de un pedido anterior (se guardaron por nombre). Si un grupo
 * obligatorio queda incompleto se completa con sus opciones por defecto; si ni así alcanza, devuelve null.
 */
export function matchOptions<G extends GroupWithDefaults>(groups: G[], before: Pick<PickedModifier, "group" | "option">[]): { options: G["options"]; changed: boolean } | null {
  const options: G["options"] = [];
  let found = 0;
  let changed = false;
  for (const g of groups) {
    const picked = g.options.filter((o) => before.some((b) => b.group === g.name && b.option === o.name)).slice(0, g.maxSelect);
    found += picked.length;
    if (picked.length < g.minSelect) {
      changed = true;
      picked.push(...g.options.filter((o) => o.isDefault && !picked.includes(o)).slice(0, g.minSelect - picked.length));
      if (picked.length < g.minSelect) return null;
    }
    options.push(...picked);
  }
  return { options, changed: changed || found < before.length };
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
