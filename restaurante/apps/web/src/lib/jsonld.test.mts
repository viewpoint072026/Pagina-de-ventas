import assert from "node:assert/strict";
import { test } from "node:test";
import { breadcrumbJsonLd, jsonLdString, restaurantJsonLd } from "./jsonld.ts";
import { menuPriceRange } from "./menu-jsonld.ts";
import { FALLBACK_SITE, type SiteData } from "./site.ts";

const main = FALLBACK_SITE.locations[0];
const site: SiteData = { ...FALLBACK_SITE, cuisine: "Colombiana, Parrilla,", social: [{ key: "instagram", label: "Instagram", href: "https://www.instagram.com/casalena" }] };

test("la ficha del restaurante agrupa los días con el mismo horario y separa los turnos", () => {
  const split = [{ open: "07:30", close: "15:30" }, { open: "18:00", close: "01:00" }];
  const d = restaurantJsonLd(site, { ...main, hours: [[], split, split, split, split, split, [{ open: "18:00", close: "01:00" }]] }, "es");
  assert.deepEqual(d.openingHoursSpecification, [
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "07:30", closes: "15:30" },
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "18:00", closes: "01:00" },
  ]);
});

test("un festivo cerrado va de 00:00 a 00:00 y uno con horario propio lo conserva", () => {
  const d = restaurantJsonLd(site, { ...main, specialDays: [{ date: "2026-12-25", closed: true }, { date: "2026-12-31", closed: false, open: "12:00", close: "18:00" }] }, "es");
  assert.deepEqual(d.specialOpeningHoursSpecification?.map((s) => [s.validFrom, s.opens, s.closes]), [["2026-12-25", "00:00", "00:00"], ["2026-12-31", "12:00", "18:00"]]);
  assert.equal(restaurantJsonLd(site, main, "es").specialOpeningHoursSpecification, undefined);
});

test("cocina, rango de precios, reservas y enlaces en el idioma de la página", () => {
  const d = restaurantJsonLd(site, main, "en", { priceRange: "$ 6.000 – $ 98.000" });
  assert.deepEqual(d.servesCuisine, ["Colombiana", "Parrilla"]);
  assert.equal(d.priceRange, "$ 6.000 – $ 98.000");
  assert.match(String(d.acceptsReservations), /\/en\/reservations$/);
  assert.match(d.menu, /\/en\/menu$/);
  const off = restaurantJsonLd({ ...site, cuisine: "", modules: { ...site.modules, reservations: false } }, main, "es");
  assert.equal(off.acceptsReservations, false);
  assert.equal(off.servesCuisine, undefined);
});

test("no publica la calificación propia (Google no la admite)", () => {
  assert.equal("aggregateRating" in restaurantJsonLd(site, main, "es"), false);
});

test("ruta de navegación con posiciones y direcciones completas", () => {
  const d = breadcrumbJsonLd([{ name: "Menu", path: "/menu" }, { name: "Tinto", path: "/plato/tinto" }], "en");
  assert.deepEqual(d.itemListElement.map((i) => i.position), [1, 2]);
  assert.match(d.itemListElement[1].item, /^http.*\/en\/dish\/tinto$/);
});

test("rango de precios de la carta", () => {
  const cat = (...prices: number[]) => ({ slug: "c", name: "c", description: null, image: null, services: [], dishes: prices.map((price) => ({ price })) });
  const menu = (...c: ReturnType<typeof cat>[]) => ({ categories: c }) as unknown as Parameters<typeof menuPriceRange>[0];
  assert.match(menuPriceRange(menu(cat(12000, 6000), cat(98000)))!, /6\.000 – .*98\.000/);
  assert.equal(menuPriceRange(menu(cat())), null);
  assert.equal(menuPriceRange(null), null);
});

test("el JSON no puede cerrar la etiqueta script", () => {
  assert.equal(jsonLdString({ a: "</script>" }).includes("<"), false);
});
