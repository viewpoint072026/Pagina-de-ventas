/**
 * Carga el catálogo de demostración (idempotente).
 *   npm run seed                 → crea categorías, marcas, colecciones, productos demo, reseñas y cupones
 *   npm run seed -- --remove-demo → elimina los productos demo (archiva los que ya tienen pedidos)
 */
import "reflect-metadata";
import { existsSync } from "fs";
if (existsSync(".env")) process.loadEnvFile(".env");
import { PrismaClient } from "@prisma/client";
import { buildSearchText } from "../catalog/search";
import { sizeRank } from "../catalog/presenter";
import { slugify } from "../common/text";
import { BRANDS, CATEGORIES, COLLECTIONS, COLORS, COUPONS, PRODUCTS, REVIEW_SAMPLES } from "./demo-catalog";

const prisma = new PrismaClient();

/** Pseudoaleatorio determinista para que el seed sea reproducible. */
function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

async function removeDemo() {
  const demo = await prisma.product.findMany({ where: { isDemo: true }, select: { id: true } });
  let archived = 0;
  let deleted = 0;
  for (const p of demo) {
    if (await prisma.orderItem.count({ where: { productId: p.id } })) {
      await prisma.product.update({ where: { id: p.id }, data: { status: "ARCHIVED" } });
      archived++;
    } else {
      await prisma.product.delete({ where: { id: p.id } });
      deleted++;
    }
  }
  console.log(`Productos demo eliminados: ${deleted}. Archivados (tenían pedidos): ${archived}.`);
}

export async function seed(client = prisma, opts: { quiet?: boolean } = {}) {
  for (const [i, c] of CATEGORIES.entries()) {
    await client.category.upsert({ where: { slug: c.slug }, create: { ...c, sortOrder: i }, update: {} });
  }
  for (const b of BRANDS) await client.brand.upsert({ where: { slug: b.slug }, create: b, update: {} });
  for (const c of COLLECTIONS) await client.collection.upsert({ where: { slug: c.slug }, create: c, update: {} });
  const cats = new Map((await client.category.findMany()).map((c) => [c.slug, c]));
  const brands = new Map((await client.brand.findMany()).map((b) => [b.slug, b]));
  const cols = new Map((await client.collection.findMany()).map((c) => [c.slug, c]));

  let created = 0;
  const now = Date.now();
  for (const [idx, p] of PRODUCTS.entries()) {
    if (await client.product.findUnique({ where: { slug: p.slug }, select: { id: true } })) continue;
    const r = rng(p.slug);
    const cat = cats.get(p.category)!;
    const brand = brands.get(p.brand)!;
    const col = p.collection ? cols.get(p.collection) : undefined;
    const colorNames = p.colors.map((k) => COLORS[k][0]);
    const genderWord = { HOMBRE: "hombre", MUJER: "mujer", UNISEX: "unisex hombre mujer" }[p.gender];
    const reviews = REVIEW_SAMPLES.filter(() => r() > 0.35).slice(0, 4);
    const avg = reviews.length ? reviews.reduce((n, x) => n + x.rating, 0) / reviews.length : 0;
    await client.product.create({
      data: {
        slug: p.slug,
        name: p.name,
        description: p.description,
        details: p.details,
        gender: p.gender,
        categoryId: cat.id,
        brandId: brand.id,
        collectionId: col?.id,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        isNew: p.isNew ?? false,
        isFeatured: p.isFeatured ?? false,
        isDemo: true,
        soldCount: p.soldCount,
        ratingAvg: avg,
        ratingCount: reviews.length,
        searchText: buildSearchText([p.name, brand.name, cat.name, col?.name, genderWord, ...colorNames, p.compareAtPrice ? "oferta" : ""]),
        // Los más nuevos aparecen primero en "Novedades".
        createdAt: new Date(now - (p.isNew ? idx : 60 + idx) * 86_400_000),
        images: { create: p.images.map((url, i) => ({ url, alt: `${p.name} – vista ${i + 1}`, position: i })) },
        variants: {
          create: p.colors.flatMap((ck) =>
            p.sizes.map((size) => {
              const roll = r();
              // Algunas tallas agotadas o con pocas unidades, como en una tienda real.
              const stock = roll < 0.08 ? 0 : roll < 0.2 ? 1 + Math.floor(r() * 3) : 6 + Math.floor(r() * 30);
              return {
                sku: `DEMO-${slugify(p.slug).slice(0, 16)}-${slugify(COLORS[ck][0]).slice(0, 6)}-${slugify(size)}`.toUpperCase(),
                size,
                color: COLORS[ck][0],
                colorHex: COLORS[ck][1],
                stock,
                sizeOrder: sizeRank(size),
              };
            }),
          ),
        },
        reviews: {
          create: reviews.map((rv, i) => ({
            authorName: rv.name,
            rating: rv.rating,
            title: rv.title,
            body: rv.body,
            verifiedPurchase: i % 2 === 0,
            createdAt: new Date(now - (5 + i * 11) * 86_400_000),
          })),
        },
      },
    });
    created++;
  }
  for (const c of COUPONS) await client.coupon.upsert({ where: { code: c.code }, create: c, update: {} });
  if (!opts.quiet) console.log(`Catálogo demo listo: ${created} productos nuevos (${PRODUCTS.length} en total en el catálogo demo).`);
}

if (require.main === module) {
  (process.argv.includes("--remove-demo") ? removeDemo() : seed())
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
