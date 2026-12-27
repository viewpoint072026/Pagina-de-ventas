import type { Locale } from "@/i18n/config";
import { localizePath } from "../i18n/routes.ts";
import type { DishDetail, MenuData, MenuDish } from "./menu";
import { formatCop } from "./format.ts";
import { SITE_URL } from "./site.ts";

/** Datos estructurados schema.org de la carta (guía de Google para restaurantes): Menu → MenuSection → MenuItem. */

const DIET: Partial<Record<MenuDish["tags"][number], string>> = {
  VEGANO: "https://schema.org/VeganDiet",
  VEGETARIANO: "https://schema.org/VegetarianDiet",
  SIN_GLUTEN: "https://schema.org/GlutenFreeDiet",
};

export function menuItemJsonLd(d: Pick<MenuDish, "slug" | "name" | "description" | "price" | "image" | "tags" | "soldOut">, lang: Locale) {
  const diets = d.tags.map((t) => DIET[t]).filter(Boolean);
  return {
    "@type": "MenuItem",
    name: d.name,
    description: d.description,
    url: `${SITE_URL}${localizePath(`/plato/${d.slug}`, lang)}`,
    ...(d.image && { image: d.image }),
    offers: { "@type": "Offer", price: d.price, priceCurrency: "COP", availability: d.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock" },
    ...(diets.length && { suitableForDiet: diets }),
  };
}

export function menuJsonLd(menu: MenuData, restaurant: string, lang: Locale, title: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Menu",
    name: `${restaurant} · ${title}`,
    url: `${SITE_URL}${localizePath("/menu", lang)}`,
    inLanguage: lang,
    hasMenuSection: [
      ...menu.categories.map((c) => ({
        "@type": "MenuSection",
        name: c.name,
        ...(c.description && { description: c.description }),
        hasMenuItem: c.dishes.map((d) => menuItemJsonLd(d, lang)),
      })),
      ...menu.tastingMenus.map((m) => ({
        "@type": "MenuSection",
        name: m.name,
        description: m.description,
        offers: { "@type": "Offer", price: m.price, priceCurrency: "COP" },
        hasMenuItem: m.courses.map((c) => ({ "@type": "MenuItem", name: c.name, description: c.description })),
      })),
    ],
  };
}

export function dishJsonLd(d: DishDetail, lang: Locale) {
  return {
    "@context": "https://schema.org",
    ...menuItemJsonLd(d, lang),
    ...(d.calories != null && { nutrition: { "@type": "NutritionInformation", calories: `${d.calories} kcal` } }),
  };
}

/** Rango de precios de la carta («$ 6.000 – $ 98.000»), calculado con los platos que se venden hoy. */
export function menuPriceRange(menu: Pick<MenuData, "categories"> | null): string | null {
  const prices = menu?.categories.flatMap((c) => c.dishes.map((d) => d.price)).filter((p) => p > 0) ?? [];
  if (!prices.length) return null;
  const [min, max] = [Math.min(...prices), Math.max(...prices)];
  return min === max ? formatCop(min) : `${formatCop(min)} – ${formatCop(max)}`;
}
