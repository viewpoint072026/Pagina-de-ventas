import type { DishTagKey } from "@/components/ui/DishTag";

/** Tipos y utilidades de la carta (GET /menu y GET /menu/dishes/:slug), seguros en cliente y servidor. */

export type MealService = "CAFE" | "ALMUERZO" | "CENA";
export type DishTagCode = "VEGETARIANO" | "VEGANO" | "SIN_GLUTEN" | "PICANTE" | "NUEVO" | "MAS_PEDIDO";
export type AllergenCode = "GLUTEN" | "LACTEOS" | "HUEVO" | "FRUTOS_SECOS" | "MANI" | "SOYA" | "PESCADO" | "MARISCOS" | "AJONJOLI" | "MOSTAZA" | "APIO" | "SULFITOS";

export const MEAL_SERVICES: MealService[] = ["CAFE", "ALMUERZO", "CENA"];
export const DIET_TAGS: DishTagCode[] = ["VEGETARIANO", "VEGANO", "SIN_GLUTEN", "PICANTE"];
export const ALLERGENS: AllergenCode[] = ["GLUTEN", "LACTEOS", "HUEVO", "FRUTOS_SECOS", "MANI", "SOYA", "PESCADO", "MARISCOS", "AJONJOLI", "MOSTAZA", "APIO", "SULFITOS"];

/** Etiqueta de la API → clave de estilo y texto de DishTag. */
export const TAG_KEY: Record<DishTagCode, DishTagKey> = {
  VEGETARIANO: "vegetarian",
  VEGANO: "vegan",
  SIN_GLUTEN: "glutenFree",
  PICANTE: "spicy",
  NUEVO: "new",
  MAS_PEDIDO: "popular",
};

export type MenuDish = {
  slug: string;
  category: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  tags: DishTagCode[];
  allergens: AllergenCode[];
  /** Vacío = todo el día. */
  services: MealService[];
  calories: number | null;
  isDishOfMonth: boolean;
  soldOut: boolean;
  /** Sedes donde se vende (vacío = todas). */
  onlyAt: string[];
  prices: Record<string, number>;
  hasOptions?: boolean;
  popular?: boolean;
};

export type MenuCategory = { slug: string; name: string; description: string | null; image: string | null; services: MealService[]; dishes: MenuDish[] };

export type TastingMenu = {
  slug: string;
  name: string;
  description: string;
  price: number;
  pairingPrice: number | null;
  courses: { position: number; name: string; description: string; pairing: string | null }[];
};

export type MenuData = {
  currentService: MealService;
  serviceWindows: { service: MealService; from: string; to: string }[];
  locations: { slug: string; name: string; city: string }[];
  categories: MenuCategory[];
  popular: string[];
  dishOfMonth: string | null;
  tastingMenus: TastingMenu[];
};

export type DishDetail = Omit<MenuDish, "popular" | "hasOptions"> & {
  updatedAt: string;
  category: { slug: string; name: string };
  availableAt: { slug: string; name: string }[];
  modifierGroups: { id: string; name: string; minSelect: number; maxSelect: number; options: { id: string; name: string; priceDelta: number; isDefault: boolean }[] }[];
  related: Omit<MenuDish, "popular" | "hasOptions">[];
};

/** ¿Se vende el plato en la sede? (sin sede elegida, sí). */
export const soldAt = (d: Pick<MenuDish, "onlyAt">, location: string | null) => !location || !d.onlyAt.length || d.onlyAt.includes(location);

/** Precio del plato en la sede elegida. */
export const priceAt = (d: Pick<MenuDish, "price" | "prices">, location: string | null) => (location && d.prices[location]) || d.price;

/** ¿Se sirve en ese horario? (vacío = todo el día). */
export const servedIn = (services: MealService[], service: MealService | null) => !service || !services.length || services.includes(service);

/** Minúsculas sin tildes, para buscar «cafe» y encontrar «Café». */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export type MenuFilters = { q: string; service: MealService | null; diets: DishTagCode[]; without: AllergenCode[]; location: string | null };

/**
 * Aplica búsqueda y filtros a la carta. Los filtros de dieta se suman (vegano y sin gluten = ambos);
 * «sin alérgenos» oculta los platos que contienen cualquiera de los marcados.
 */
export function filterMenu(categories: MenuCategory[], f: MenuFilters): MenuCategory[] {
  const q = fold(f.q.trim());
  return categories
    .filter((c) => servedIn(c.services, f.service))
    .map((c) => ({
      ...c,
      dishes: c.dishes.filter(
        (d) =>
          soldAt(d, f.location) &&
          servedIn(d.services, f.service) &&
          f.diets.every((t) => d.tags.includes(t) || (t === "VEGETARIANO" && d.tags.includes("VEGANO"))) &&
          !f.without.some((a) => d.allergens.includes(a)) &&
          (!q || fold(`${d.name} ${d.description}`).includes(q)),
      ),
    }))
    .filter((c) => c.dishes.length);
}

const KNOWN_IMAGE_HOSTS = ["images.unsplash.com"];

/**
 * next/image solo optimiza hosts declarados en next.config (Unsplash y la API). Una foto con otra URL
 * pegada desde el panel se muestra tal cual para no romper la página.
 */
export function isOptimizable(src: string, apiUrl: string): boolean {
  try {
    const u = new URL(src);
    return KNOWN_IMAGE_HOSTS.includes(u.hostname) || u.origin === new URL(apiUrl).origin;
  } catch {
    return false;
  }
}
