import assert from "node:assert/strict";
import { test } from "node:test";
import { localizePath, parsePublicPath, switchLocale, SEGMENTS_EN } from "./routes.ts";

test("el español no lleva prefijo", () => {
  assert.equal(localizePath("/", "es"), "/");
  assert.equal(localizePath("/reservas", "es"), "/reservas");
  assert.equal(localizePath("/menu/plato/arepa-de-choclo", "es"), "/menu/plato/arepa-de-choclo");
});

test("el inglés lleva /en y traduce los segmentos conocidos", () => {
  assert.equal(localizePath("/", "en"), "/en");
  assert.equal(localizePath("/reservas", "en"), "/en/reservations");
  assert.equal(localizePath("/menu/plato/arepa-de-choclo", "en"), "/en/menu/dish/arepa-de-choclo");
  assert.equal(localizePath("/legal/privacidad", "en"), "/en/legal/privacy");
});

test("conserva la consulta y el ancla", () => {
  assert.equal(localizePath("/menu?categoria=cafe#top", "en"), "/en/menu?categoria=cafe#top");
  assert.equal(switchLocale("/en/menu?categoria=cafe", "es"), "/menu?categoria=cafe");
});

test("lee la URL pública y devuelve la ruta interna", () => {
  assert.deepEqual(parsePublicPath("/en/reservations"), { locale: "en", internalPath: "/reservas" });
  assert.deepEqual(parsePublicPath("/en"), { locale: "en", internalPath: "/" });
  assert.deepEqual(parsePublicPath("/eventos"), { locale: "es", internalPath: "/eventos" });
  // "/english" no es el prefijo de idioma
  assert.deepEqual(parsePublicPath("/english"), { locale: "es", internalPath: "/english" });
});

test("la forma interna con /es equivale a la URL sin prefijo", () => {
  // Al generar la página, el botón de idioma no debe apuntar a /en/es/menu.
  assert.deepEqual(parsePublicPath("/es"), { locale: "es", internalPath: "/" });
  assert.equal(switchLocale("/es", "en"), "/en");
  assert.equal(switchLocale("/es/reservas", "en"), "/en/reservations");
  assert.deepEqual(parsePublicPath("/especiales"), { locale: "es", internalPath: "/especiales" });
});

test("ida y vuelta entre idiomas para todas las secciones", () => {
  for (const es of Object.keys(SEGMENTS_EN)) {
    const en = switchLocale(`/${es}`, "en");
    assert.equal(switchLocale(en, "es"), `/${es}`);
  }
});

test("no hay dos secciones con la misma traducción", () => {
  const values = Object.values(SEGMENTS_EN);
  assert.equal(new Set(values).size, values.length);
});
