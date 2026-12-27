import { couponDiscount, couponIssue, deliveryFeeFor, matchOptions, pickModifiers, tipFor } from "./pricing";

const groups = [
  { name: "Término", nameEn: "Doneness", minSelect: 1, maxSelect: 1, options: [{ id: "a", name: "Medio", nameEn: "Medium", priceDelta: 0 }, { id: "b", name: "Bien asado", nameEn: null, priceDelta: 0 }] },
  { name: "Adiciones", nameEn: null, minSelect: 0, maxSelect: 2, options: [{ id: "c", name: "Queso", nameEn: null, priceDelta: 3000 }, { id: "d", name: "Huevo", nameEn: null, priceDelta: 2500 }, { id: "e", name: "Tocineta", nameEn: null, priceDelta: 4000 }] },
];
const coupon = { active: true, startsAt: null, endsAt: null, orderType: null, type: "PERCENT" as const, minSubtotal: 40_000, maxUses: null, usedCount: 0 };

describe("Precios del pedido", () => {
  it("suma las opciones y exige mínimos, máximos y opciones que existan", () => {
    expect(pickModifiers(groups, ["a", "c", "d"])).toMatchObject({ extra: 5500, invalid: false });
    expect(pickModifiers(groups, []).invalid).toBe(true);
    expect(pickModifiers(groups, ["a", "b"]).invalid).toBe(true);
    expect(pickModifiers(groups, ["a", "c", "d", "e"]).invalid).toBe(true);
    expect(pickModifiers(groups, ["a", "zzz"]).invalid).toBe(true);
    expect(pickModifiers(groups, ["a", "c", "c"]).invalid).toBe(true);
  });

  it("volver a pedir: busca las opciones por nombre y completa lo obligatorio con lo que viene por defecto", () => {
    const today = groups.map((g) => ({ ...g, options: g.options.map((o) => ({ ...o, isDefault: o.id === "a" })) }));
    const ids = (before: [string, string][], gs = today) => {
      const r = matchOptions(gs, before.map(([group, option]) => ({ group, option })));
      return r && { ids: r.options.map((o) => o.id), changed: r.changed };
    };
    expect(ids([["Término", "Bien asado"], ["Adiciones", "Queso"]])).toEqual({ ids: ["b", "c"], changed: false });
    expect(ids([["Término", "Bien asado"], ["Adiciones", "Piña"]])).toEqual({ ids: ["b"], changed: true });
    expect(ids([["Término", "Azul"]])).toEqual({ ids: ["a"], changed: true });
    expect(ids([["Término", "Azul"]], today.map((g) => ({ ...g, options: g.options.map((o) => ({ ...o, isDefault: false })) })))).toBeNull();
  });

  it("domicilio gratis desde el subtotal de la zona", () => {
    expect(deliveryFeeFor({ fee: 4900, freeFrom: 90_000 }, 89_999)).toBe(4900);
    expect(deliveryFeeFor({ fee: 4900, freeFrom: 90_000 }, 90_000)).toBe(0);
    expect(deliveryFeeFor({ fee: 4900, freeFrom: null }, 900_000)).toBe(4900);
  });

  it("cupones: vigencia, tipo, usos y mínimo", () => {
    const now = new Date();
    expect(couponIssue(coupon, "PICKUP", 40_000, now)).toBeNull();
    expect(couponIssue(coupon, "PICKUP", 39_999, now)).toBe("min");
    expect(couponIssue({ ...coupon, active: false }, "PICKUP", 40_000, now)).toBe("inactive");
    expect(couponIssue({ ...coupon, endsAt: now }, "PICKUP", 40_000, now)).toBe("inactive");
    expect(couponIssue({ ...coupon, orderType: "PICKUP" }, "DELIVERY", 40_000, now)).toBe("type");
    expect(couponIssue({ ...coupon, type: "FREE_DELIVERY" }, "PICKUP", 40_000, now)).toBe("type");
    expect(couponIssue({ ...coupon, maxUses: 2, usedCount: 2 }, "PICKUP", 40_000, now)).toBe("used");
  });

  it("descuentos y propina", () => {
    expect(couponDiscount({ type: "PERCENT", value: 10 }, 45_550, 4900)).toBe(4555);
    expect(couponDiscount({ type: "FIXED", value: 5000 }, 3000, 0)).toBe(3000);
    expect(couponDiscount({ type: "FREE_DELIVERY", value: 0 }, 50_000, 4900)).toBe(4900);
    expect(tipFor(45_550, { tipPercent: 10 })).toBe(4600);
    expect(tipFor(45_550, { tip: 2000, tipPercent: 10 })).toBe(2000);
    expect(tipFor(45_550, {})).toBe(0);
  });
});
