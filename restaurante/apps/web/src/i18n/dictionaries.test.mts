import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const load = (name: string) => JSON.parse(readFileSync(new URL(`./dictionaries/${name}.json`, import.meta.url), "utf8"));

/** Lista las rutas de todas las hojas: "nav.menu", "home.moments.0.name"… */
function keys(value: unknown, prefix = ""): string[] {
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

test("el inglés tiene exactamente las mismas claves que el español", () => {
  const es = keys(load("es")).sort();
  const en = keys(load("en")).sort();
  assert.deepEqual(en, es);
});

test("ningún texto está vacío", () => {
  for (const lang of ["es", "en"]) {
    const dict = load(lang);
    for (const k of keys(dict)) {
      const v: unknown = k.split(".").reduce((o: Record<string, unknown>, p) => o[p] as Record<string, unknown>, dict);
      assert.ok(typeof v === "string" && v.trim().length > 0, `${lang}: ${k} vacío`);
    }
  }
});
