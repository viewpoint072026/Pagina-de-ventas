import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type Gender } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { normalize } from "../common/text";
import type { ProductQueryDto, ReviewDto } from "./dto";
import { cardInclude, detailInclude, toCard, toDetail } from "./presenter";
import { expandQuery, relevance } from "./search";

const GENDER: Record<string, Gender> = { hombre: "HOMBRE", mujer: "MUJER", unisex: "UNISEX" };

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Filtros comunes (sin paginar ni ordenar). */
  private where(q: ProductQueryDto): Prisma.ProductWhereInput {
    const and: Prisma.ProductWhereInput[] = [{ status: "ACTIVE" }];
    if (q.ids?.length) and.push({ id: { in: q.ids.filter((id) => /^[0-9a-f-]{36}$/.test(id)) } });
    if (q.genero?.length) {
      const g = q.genero.map((x) => GENDER[x]);
      // Lo unisex aparece también en Hombre y en Mujer.
      if (!g.includes("UNISEX") && g.length < 3) g.push("UNISEX");
      and.push({ gender: { in: g } });
    }
    if (q.categoria?.length) and.push({ category: { slug: { in: q.categoria } } });
    if (q.marca?.length) and.push({ brand: { slug: { in: q.marca } } });
    if (q.coleccion) and.push({ collection: { slug: q.coleccion } });
    if (q.min !== undefined) and.push({ price: { gte: q.min } });
    if (q.max !== undefined) and.push({ price: { lte: q.max } });
    if (q.valoracion) and.push({ ratingAvg: { gte: q.valoracion - 0.25 } });
    if (q.etiqueta === "nuevo") and.push({ isNew: true });
    if (q.etiqueta === "destacado") and.push({ isFeatured: true });
    if (q.etiqueta === "oferta") and.push({ compareAtPrice: { not: null } });
    if (q.talla?.length || q.color?.length || q.disponible) {
      and.push({
        variants: {
          some: {
            ...(q.talla?.length ? { size: { in: q.talla } } : {}),
            ...(q.color?.length ? { color: { in: q.color } } : {}),
            ...(q.disponible ? { stock: { gt: 0 } } : {}),
          },
        },
      });
    }
    if (q.q) {
      for (const alts of expandQuery(q.q)) and.push({ OR: alts.map((a) => ({ searchText: { contains: a } })) });
    }
    return { AND: and };
  }

  async list(q: ProductQueryDto) {
    const where = this.where(q);
    const perPage = q.porPagina ?? 12;
    const page = q.pagina ?? 1;
    const sort = q.orden ?? (q.q ? "relevancia" : "relevancia");

    if (sort === "relevancia" && q.q) {
      // Con texto: puntaje en memoria sobre los candidatos (catálogos de miles de productos).
      const candidates = await this.prisma.product.findMany({
        where,
        select: { id: true, name: true, searchText: true, isFeatured: true, soldCount: true, createdAt: true },
        take: 2000,
      });
      const terms = expandQuery(q.q);
      const ranked = candidates
        .map((c) => ({ id: c.id, s: relevance(terms, c.name, c.searchText, { featured: c.isFeatured, soldCount: c.soldCount }), t: c.createdAt.getTime() }))
        .sort((a, b) => b.s - a.s || b.t - a.t);
      const ids = ranked.slice((page - 1) * perPage, page * perPage).map((r) => r.id);
      const rows = await this.prisma.product.findMany({ where: { id: { in: ids } }, include: cardInclude });
      const byId = new Map(rows.map((r) => [r.id, r]));
      return this.page(ids.map((id) => toCard(byId.get(id)!)), ranked.length, page, perPage);
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] = {
      relevancia: [{ isFeatured: "desc" }, { soldCount: "desc" }, { createdAt: "desc" }],
      popularidad: [{ soldCount: "desc" }, { ratingCount: "desc" }],
      novedades: [{ isNew: "desc" }, { createdAt: "desc" }],
      "precio-asc": [{ price: "asc" }],
      "precio-desc": [{ price: "desc" }],
      valoracion: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
    }[sort] as Prisma.ProductOrderByWithRelationInput[];
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({ where, include: cardInclude, orderBy: [...orderBy, { id: "asc" }], skip: (page - 1) * perPage, take: perPage }),
    ]);
    return this.page(rows.map(toCard), total, page, perPage);
  }

  private page<T>(items: T[], total: number, page: number, perPage: number) {
    return { items, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
  }

  /** Opciones de filtro disponibles para la búsqueda actual (sin aplicar los propios filtros de faceta). */
  async facets(q: ProductQueryDto) {
    const base = this.where({ q: q.q, genero: q.genero, categoria: q.categoria, coleccion: q.coleccion, etiqueta: q.etiqueta });
    const [categories, brands, variants, price] = await Promise.all([
      this.prisma.category.findMany({
        orderBy: { sortOrder: "asc" },
        select: { slug: true, name: true, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
      }),
      this.prisma.brand.findMany({
        where: { products: { some: base } },
        orderBy: { name: "asc" },
        select: { slug: true, name: true, _count: { select: { products: { where: base } } } },
      }),
      this.prisma.productVariant.findMany({
        where: { product: base },
        distinct: ["size", "color"],
        select: { size: true, color: true, colorHex: true, sizeOrder: true },
      }),
      this.prisma.product.aggregate({ where: base, _min: { price: true }, _max: { price: true } }),
    ]);
    const sizes = [...new Map(variants.map((v) => [v.size, v.sizeOrder])).entries()].sort((a, b) => a[1] - b[1]).map(([s]) => s);
    const colors = [...new Map(variants.map((v) => [v.color, v.colorHex])).entries()].map(([name, hex]) => ({ name, hex })).sort((a, b) => a.name.localeCompare(b.name));
    return {
      categories: categories.map((c) => ({ slug: c.slug, name: c.name, count: c._count.products })),
      brands: brands.map((b) => ({ slug: b.slug, name: b.name, count: b._count.products })),
      sizes,
      colors,
      price: { min: price._min.price ?? 0, max: price._max.price ?? 0 },
    };
  }

  async detail(slug: string) {
    const p = await this.prisma.product.findFirst({ where: { slug, status: "ACTIVE" }, include: detailInclude });
    if (!p) throw new NotFoundException("Producto no encontrado");
    const [related, distribution] = await Promise.all([
      this.prisma.product.findMany({
        where: { status: "ACTIVE", id: { not: p.id }, OR: [{ categoryId: p.categoryId }, { collectionId: p.collectionId ?? undefined }] },
        include: cardInclude,
        orderBy: [{ soldCount: "desc" }],
        take: 8,
      }),
      this.prisma.review.groupBy({ by: ["rating"], where: { productId: p.id, hidden: false }, _count: true }),
    ]);
    const dist = [5, 4, 3, 2, 1].map((r) => ({ rating: r, count: distribution.find((d) => d.rating === r)?._count ?? 0 }));
    return { product: toDetail(p), related: related.map(toCard), ratingDistribution: dist };
  }

  async suggest(q: string) {
    const terms = expandQuery(q);
    if (!terms.length) return { products: [], categories: [] };
    const and = terms.map((alts) => ({ OR: alts.map((a) => ({ searchText: { contains: a } })) }));
    const [rows, categories] = await Promise.all([
      this.prisma.product.findMany({
        where: { status: "ACTIVE", AND: and },
        select: { id: true, slug: true, name: true, price: true, compareAtPrice: true, soldCount: true, isFeatured: true, searchText: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true, alt: true } }, brand: { select: { name: true } } },
        take: 200,
      }),
      this.prisma.category.findMany({ select: { slug: true, name: true } }),
    ]);
    const products = rows
      .map((r) => ({ r, s: relevance(terms, r.name, r.searchText, { featured: r.isFeatured, soldCount: r.soldCount }) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map(({ r }) => ({ id: r.id, slug: r.slug, name: r.name, brand: r.brand.name, price: r.price, compareAtPrice: r.compareAtPrice, image: r.images[0] ?? null }));
    const flat = terms.flat();
    return {
      products,
      categories: categories.filter((c) => flat.some((t) => normalize(c.name).startsWith(t) || normalize(c.slug).startsWith(t))).slice(0, 4),
      total: rows.length,
    };
  }

  async home() {
    const active = { status: "ACTIVE" as const };
    const [featured, newArrivals, bestSellers, onSale, categories, collections, brands] = await Promise.all([
      this.prisma.product.findMany({ where: { ...active, isFeatured: true }, include: cardInclude, orderBy: { soldCount: "desc" }, take: 8 }),
      this.prisma.product.findMany({ where: { ...active, isNew: true }, include: cardInclude, orderBy: { createdAt: "desc" }, take: 8 }),
      this.prisma.product.findMany({ where: active, include: cardInclude, orderBy: [{ soldCount: "desc" }, { ratingCount: "desc" }], take: 8 }),
      this.prisma.product.findMany({ where: { ...active, compareAtPrice: { not: null } }, include: cardInclude, orderBy: { soldCount: "desc" }, take: 8 }),
      this.categories(),
      this.prisma.collection.findMany({ where: { featured: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, description: true, image: true } }),
      this.prisma.brand.findMany({ orderBy: { name: "asc" }, select: { slug: true, name: true, description: true } }),
    ]);
    return {
      featured: featured.map(toCard),
      newArrivals: newArrivals.map(toCard),
      bestSellers: bestSellers.map(toCard),
      onSale: onSale.map(toCard),
      categories,
      collections,
      brands,
    };
  }

  async categories() {
    const rows = await this.prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true, description: true, image: true, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
    });
    return rows.map(({ _count, ...c }) => ({ ...c, count: _count.products }));
  }

  async collections() {
    return this.prisma.collection.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, description: true, image: true, featured: true } });
  }

  async collection(slug: string) {
    const c = await this.prisma.collection.findUnique({ where: { slug }, select: { slug: true, name: true, description: true, image: true } });
    if (!c) throw new NotFoundException("Colección no encontrada");
    return c;
  }

  async brands() {
    return this.prisma.brand.findMany({ orderBy: { name: "asc" }, select: { slug: true, name: true, description: true } });
  }

  // ------------------------------------------------------------------ reseñas

  async reviews(slug: string, page = 1) {
    const p = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (!p) throw new NotFoundException("Producto no encontrado");
    const perPage = 10;
    const where = { productId: p.id, hidden: false };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        select: { id: true, authorName: true, rating: true, title: true, body: true, verifiedPurchase: true, createdAt: true },
      }),
    ]);
    return { items, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
  }

  async addReview(userId: string, slug: string, dto: ReviewDto) {
    const p = await this.prisma.product.findFirst({ where: { slug, status: "ACTIVE" }, select: { id: true } });
    if (!p) throw new NotFoundException("Producto no encontrado");
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { firstName: true, lastName: true } });
    const bought = await this.prisma.orderItem.count({
      where: { productId: p.id, order: { userId, status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] } } },
    });
    try {
      const review = await this.prisma.review.create({
        data: {
          productId: p.id,
          userId,
          authorName: `${user.firstName} ${user.lastName.charAt(0)}.`,
          rating: dto.rating,
          title: dto.title,
          body: dto.body,
          verifiedPurchase: bought > 0,
        },
        select: { id: true, authorName: true, rating: true, title: true, body: true, verifiedPurchase: true, createdAt: true },
      });
      await this.refreshRating(p.id);
      return review;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictException("Ya publicaste una reseña de este producto");
      throw e;
    }
  }

  async refreshRating(productId: string) {
    const agg = await this.prisma.review.aggregate({ where: { productId, hidden: false }, _avg: { rating: true }, _count: true });
    await this.prisma.product.update({ where: { id: productId }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
  }
}
