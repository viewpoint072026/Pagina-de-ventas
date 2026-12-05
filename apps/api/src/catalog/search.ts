import { normalize } from "../common/text";

/**
 * Sinónimos para el buscador: lo que la gente escribe en Colombia → cómo
 * aparece en el catálogo. Cada término de la búsqueda acepta cualquiera de
 * sus equivalentes.
 */
const SYNONYMS: string[][] = [
  ["camiseta", "camisetas", "tshirt", "t-shirt", "playera", "polo", "remera"],
  ["camisa", "camisas", "blusa"],
  ["pantalon", "pantalones", "chino", "jogger", "sudadera de pantalon"],
  ["jean", "jeans", "vaquero", "denim", "blue jean"],
  ["chaqueta", "chaquetas", "chamarra", "abrigo", "blazer", "bomber", "chaqueton", "saco"],
  ["sudadera", "sudaderas", "buzo", "hoodie", "busos", "buso", "sueter", "sweater", "saco tejido", "capota"],
  ["calzado", "zapato", "zapatos", "tenis", "botas", "sneakers", "tacones"],
  ["accesorio", "accesorios", "gorra", "gafas", "lentes", "reloj", "bolso", "morral", "mochila", "cartera", "gorro"],
  ["hombre", "hombres", "caballero", "masculino"],
  ["mujer", "mujeres", "dama", "femenino"],
  ["negro", "negra", "black"],
  ["blanco", "blanca", "white"],
  ["gris", "grey", "gray"],
  ["azul", "navy", "indigo"],
  ["oferta", "ofertas", "descuento", "sale", "rebaja"],
];

const index = new Map<string, string[]>();
for (const group of SYNONYMS) {
  const g = group.map(normalize);
  for (const w of g) index.set(w, g);
}

/** Quita plurales simples para que "chaquetas" encuentre "chaqueta". */
function stem(w: string) {
  if (w.length > 4 && w.endsWith("es")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s")) return w.slice(0, -1);
  return w;
}

/** Cada término con sus alternativas (todas sin tildes y en minúsculas). */
export function expandQuery(q: string): string[][] {
  return normalize(q)
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w.length >= 2)
    .slice(0, 6)
    .map((w) => {
      const alts = new Set<string>([w, stem(w), ...(index.get(w) ?? []), ...(index.get(stem(w)) ?? [])]);
      return [...alts].filter((a) => a.length >= 2);
    });
}

/** Puntaje de relevancia: coincidencias en el nombre pesan más que en el resto. */
export function relevance(terms: string[][], name: string, searchText: string, boost: { featured: boolean; soldCount: number }) {
  const n = normalize(name);
  let score = 0;
  for (const alts of terms) {
    if (alts.some((a) => n.split(/\s+/).some((w) => w.startsWith(a)))) score += 10;
    else if (alts.some((a) => n.includes(a))) score += 6;
    else if (alts.some((a) => searchText.includes(a))) score += 3;
  }
  return score + (boost.featured ? 1 : 0) + Math.min(boost.soldCount / 100, 2);
}

/** Texto plano que se indexa para la búsqueda. */
export function buildSearchText(parts: (string | null | undefined)[]) {
  return normalize(parts.filter(Boolean).join(" "));
}
