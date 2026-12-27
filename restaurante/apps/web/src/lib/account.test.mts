import assert from "node:assert/strict";
import { test } from "node:test";
import { coverage, PASSWORD_RULE, safeNext } from "./account.ts";
import type { OrderLocation } from "./orders.ts";

test("después de ingresar solo se vuelve a rutas del sitio", () => {
  assert.equal(safeNext("/pedidos/pagar?x=1", "/cuenta"), "/pedidos/pagar?x=1");
  for (const bad of [null, "", "https://malo.example", "//malo.example", "/\\malo.example", "/\t/malo.example", "javascript:alert(1)", "cuenta"]) assert.equal(safeNext(bad, "/cuenta"), "/cuenta");
});

test("la dirección encuentra su sede y zona sin importar tildes ni mayúsculas", () => {
  const zone = (id: string, neighborhoods: string[]) => ({ id, name: id, neighborhoods, fee: 0, minOrder: 0, freeFrom: null, etaMinutes: 40 });
  const location = (slug: string, city: string, zones: OrderLocation["zones"]): OrderLocation => ({ slug, name: slug, address: "", neighborhood: null, city, whatsapp: null, zones });
  const all = [location("chapinero", "Bogotá", [zone("a", ["Rosales"]), zone("b", ["El Chicó"])]), location("usaquen", "Bogotá", [zone("c", ["El Chicó"])]), location("medellin", "Medellín", [zone("d", ["Rosales"])])];
  assert.deepEqual(coverage({ city: "bogota", neighborhood: " el chico " }, all), { location: "chapinero", zoneId: "b", neighborhood: "El Chicó" });
  assert.equal(coverage({ city: "Bogotá", neighborhood: "El Chicó" }, all, "usaquen")?.zoneId, "c");
  assert.equal(coverage({ city: "Medellín", neighborhood: "Rosales" }, all)?.location, "medellin");
  assert.equal(coverage({ city: "Bogotá", neighborhood: "Suba" }, all), null);
  assert.equal(coverage({ city: "Bogotá", neighborhood: null }, all), null);
});

test("la contraseña pide letras y números", () => {
  assert.ok(PASSWORD_RULE.test("ClaveSegura1"));
  for (const bad of ["corta1", "sololetras", "12345678"]) assert.ok(!PASSWORD_RULE.test(bad));
});
