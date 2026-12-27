import assert from "node:assert/strict";
import { test } from "node:test";
import { addLine, countItems, defaultOptions, EMPTY_CART, fitCart, incompleteGroup, newKey, parseCart, setQuantity, toggleOption, whatsappOrder, type OrderOptions } from "./orders.ts";

const line = { dish: "hamburguesa", options: ["a", "b"], notes: "", quantity: 1, name: "Hamburguesa", optionNames: [], image: null, unitPrice: 30_000 };

test("el mismo plato con las mismas opciones se junta; con otra nota, no", () => {
  let lines = addLine([], line);
  lines = addLine(lines, { ...line, options: ["b", "a"], quantity: 2 });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].quantity, 3);
  lines = addLine(lines, { ...line, notes: "sin sal" });
  assert.equal(lines.length, 2);
  assert.equal(countItems(lines), 4);
  assert.equal(addLine(lines, { ...line, quantity: 50 })[0].quantity, 20);
  assert.equal(setQuantity(lines, lines[0].key, 0).length, 1);
});

test("un carrito dañado no rompe la página", () => {
  assert.deepEqual(parseCart("{mal"), EMPTY_CART);
  assert.deepEqual(parseCart(null), EMPTY_CART);
  assert.equal(parseCart(JSON.stringify({ lines: [{ dish: 1 }, null, { ...line, key: "k" }] })).lines.length, 1);
});

test("ajusta sede, tipo y zona a lo disponible", () => {
  const zone = { id: "z1", name: "Norte", neighborhoods: ["Rosales"], fee: 1, minOrder: 0, freeFrom: null, etaMinutes: 30 };
  const base = { slug: "a", name: "A", address: "", neighborhood: null, city: "", whatsapp: null };
  const o: OrderOptions = { delivery: true, pickup: true, giftCards: true, suggestedTipPercent: 10, pickupMinutes: 25, paymentMethods: [], locations: [{ ...base, zones: [zone] }, { ...base, slug: "b", zones: [] }] };
  assert.deepEqual(fitCart({ ...EMPTY_CART, location: "x", zoneId: "z1", neighborhood: "Rosales" }, o), { ...EMPTY_CART, location: "a", zoneId: "z1", neighborhood: "Rosales" });
  assert.equal(fitCart({ ...EMPTY_CART, location: "b", zoneId: "z1", neighborhood: "Rosales" }, o).type, "PICKUP");
  assert.equal(fitCart({ ...EMPTY_CART, zoneId: "z1", neighborhood: "Otro" }, o).zoneId, null);
  assert.equal(fitCart({ ...EMPTY_CART, type: "PICKUP" }, { ...o, pickup: false }).type, "DELIVERY");
});

test("opciones: por defecto, reemplazo en grupos de una y tope en los demás", () => {
  const opt = (id: string, isDefault = false) => ({ id, name: id, priceDelta: 0, isDefault });
  const one = { id: "g1", name: "Término", minSelect: 1, maxSelect: 1, options: [opt("a", true), opt("b")] };
  const many = { id: "g2", name: "Adiciones", minSelect: 0, maxSelect: 2, options: [opt("c"), opt("d"), opt("e")] };
  assert.deepEqual(defaultOptions([one, many]), ["a"]);
  assert.deepEqual(toggleOption(one, ["a", "c"], "b"), ["c", "b"]);
  assert.deepEqual(toggleOption(one, ["a"], "a"), ["a"]);
  assert.deepEqual(toggleOption(many, ["a", "c", "d"], "e"), ["a", "c", "d"]);
  assert.deepEqual(toggleOption(many, ["a", "c", "d"], "c"), ["a", "d"]);
  assert.equal(incompleteGroup([many, one], ["c"])?.id, "g1");
  assert.equal(incompleteGroup([many, one], ["b"]), null);
});

test("el identificador del envío es un UUID v4", () => {
  assert.match(newKey(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(newKey(), newKey());
});

test("resumen para WhatsApp", () => {
  const text = whatsappOrder(
    { intro: "Hola", delivery: "Domicilio", pickup: "Recoger en", when: "Para", note: "nota", total: "Total" },
    { type: "DELIVERY", location: "Chapinero", neighborhood: "Rosales", address: "", when: "ya", name: "", lines: [{ quantity: 2, name: "Café", options: ["Grande"], notes: "sin azúcar" }], total: "$ 10.000" },
  );
  assert.equal(text, "Hola\n\n• 2 × Café (Grande) · nota: sin azúcar\n\nDomicilio: Rosales\nPara: ya\nTotal: $ 10.000");
});
