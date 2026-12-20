import assert from "node:assert/strict";
import { test } from "node:test";
import { filterMenu, isOptimizable, priceAt, type MenuCategory, type MenuDish, type MenuFilters } from "./menu.ts";

const dish = (slug: string, over: Partial<MenuDish> = {}): MenuDish => ({
  slug, category: "c", name: slug, description: "", price: 10_000, image: null, tags: [], allergens: [], services: [],
  calories: null, isDishOfMonth: false, soldOut: false, onlyAt: [], prices: {}, ...over,
});

const MENU: MenuCategory[] = [
  { slug: "cafe", name: "Café", description: null, image: null, services: [], dishes: [dish("tinto", { name: "Tinto de origen", tags: ["VEGANO", "SIN_GLUTEN"] }), dish("capuchino", { allergens: ["LACTEOS"], tags: ["VEGETARIANO"] })] },
  { slug: "desayunos", name: "Desayunos", description: null, image: null, services: ["CAFE"], dishes: [dish("calentado", { allergens: ["HUEVO"] })] },
  { slug: "fuertes", name: "Fuertes", description: null, image: null, services: ["ALMUERZO", "CENA"], dishes: [dish("pulpo", { services: ["CENA"], allergens: ["MARISCOS"] }), dish("ajiaco", { name: "Ajiaco santafereño", onlyAt: ["chapinero"], prices: { chapinero: 34_000 } })] },
];
const none: MenuFilters = { q: "", service: null, diets: [], without: [], location: null };
const slugs = (cats: MenuCategory[]) => cats.flatMap((c) => c.dishes.map((d) => d.slug));

test("sin filtros muestra toda la carta", () => {
  assert.deepEqual(slugs(filterMenu(MENU, none)), ["tinto", "capuchino", "calentado", "pulpo", "ajiaco"]);
});

test("filtra por horario respetando categoría y plato", () => {
  assert.deepEqual(slugs(filterMenu(MENU, { ...none, service: "CAFE" })), ["tinto", "capuchino", "calentado"]);
  assert.deepEqual(slugs(filterMenu(MENU, { ...none, service: "ALMUERZO" })), ["tinto", "capuchino", "ajiaco"]);
});

test("vegetariano incluye lo vegano; las dietas se suman", () => {
  assert.deepEqual(slugs(filterMenu(MENU, { ...none, diets: ["VEGETARIANO"] })), ["tinto", "capuchino"]);
  assert.deepEqual(slugs(filterMenu(MENU, { ...none, diets: ["VEGETARIANO", "SIN_GLUTEN"] })), ["tinto"]);
});

test("oculta los alérgenos marcados y las categorías que quedan vacías", () => {
  const r = filterMenu(MENU, { ...none, without: ["HUEVO", "LACTEOS"] });
  assert.deepEqual(slugs(r), ["tinto", "pulpo", "ajiaco"]);
  assert.deepEqual(r.map((c) => c.slug), ["cafe", "fuertes"]);
});

test("busca sin tildes ni mayúsculas", () => {
  assert.deepEqual(slugs(filterMenu(MENU, { ...none, q: "SANTAFERENO" })), ["ajiaco"]);
});

test("respeta la sede y su precio", () => {
  assert.deepEqual(slugs(filterMenu(MENU, { ...none, location: "medellin" })), ["tinto", "capuchino", "calentado", "pulpo"]);
  const ajiaco = MENU[2].dishes[1];
  assert.equal(priceAt(ajiaco, "chapinero"), 34_000);
  assert.equal(priceAt(ajiaco, null), 10_000);
});

test("optimiza solo las fotos de hosts conocidos", () => {
  assert.equal(isOptimizable("https://images.unsplash.com/photo-1?w=10", "http://localhost:4001"), true);
  assert.equal(isOptimizable("http://localhost:4001/media/platos/a.jpg", "http://localhost:4001"), true);
  assert.equal(isOptimizable("https://otro.example.com/a.jpg", "http://localhost:4001"), false);
  assert.equal(isOptimizable("no-es-url", "http://localhost:4001"), false);
});
