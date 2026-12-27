import type { Prisma } from "@prisma/client";
import { discountPercent } from "../common/money";

/** Talla en orden natural: XS < S < M < L < XL; números de calzado/jean de menor a mayor. */
export const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "ÚNICA", "UNICA"];
export function sizeRank(size: string) {
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  if (i >= 0) return i;
  const n = Number(size.replace(",", "."));
  return Number.isFinite(n) ? 100 + n : 500;
}

export const cardInclude = {
  brand: { select: { name: true, slug: true } },
  category: { select: { name: true, slug: true } },
  images: { orderBy: { position: "asc" }, take: 2, select: { url: true, alt: true } },
  variants: { select: { size: true, color: true, colorHex: true, stock: true, sizeOrder: true } },
} satisfies Prisma.ProductInclude;

export type CardProduct = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

function uniqueColors(variants: { color: string; colorHex: string }[]) {
  const seen = new Map<string, string>();
  for (const v of variants) if (!seen.has(v.color)) seen.set(v.color, v.colorHex);
  return [...seen].map(([name, hex]) => ({ name, hex }));
}
function uniqueSizes(variants: { size: string; sizeOrder: number }[]) {
  return [...new Map(variants.map((v) => [v.size, v.sizeOrder])).entries()].sort((a, b) => a[1] - b[1]).map(([s]) => s);
}

export function toCard(p: CardProduct) {
  const totalStock = p.variants.reduce((n, v) => n + v.stock, 0);
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    gender: p.gender,
    brand: p.brand,
    category: p.category,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    discountPercent: discountPercent(p.price, p.compareAtPrice),
    isNew: p.isNew,
    isFeatured: p.isFeatured,
    isDemo: p.isDemo,
    ratingAvg: Math.round(p.ratingAvg * 10) / 10,
    ratingCount: p.ratingCount,
    soldCount: p.soldCount,
    images: p.images,
    colors: uniqueColors(p.variants),
    sizes: uniqueSizes(p.variants),
    inStock: totalStock > 0,
    lowStock: totalStock > 0 && totalStock <= 5,
  };
}

export const detailInclude = {
  brand: { select: { name: true, slug: true, description: true } },
  category: { select: { name: true, slug: true } },
  collection: { select: { name: true, slug: true } },
  images: { orderBy: { position: "asc" }, select: { url: true, alt: true, color: true } },
  variants: { orderBy: [{ sizeOrder: "asc" }, { color: "asc" }], select: { id: true, sku: true, size: true, color: true, colorHex: true, stock: true, sizeOrder: true } },
} satisfies Prisma.ProductInclude;

export type DetailProduct = Prisma.ProductGetPayload<{ include: typeof detailInclude }>;

export function toDetail(p: DetailProduct) {
  return {
    ...toCard({ ...p, images: p.images.slice(0, 2) }),
    description: p.description,
    details: p.details,
    collection: p.collection,
    brand: p.brand,
    images: p.images,
    variants: p.variants.map(({ id, sku, size, color, colorHex, stock }) => ({ id, sku, size, color, colorHex, stock })),
  };
}
