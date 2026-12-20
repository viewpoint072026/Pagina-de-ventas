import { createHash } from "crypto";
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type OrderStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { slugify } from "../common/text";
import { buildSearchText } from "../catalog/search";
import { sizeRank } from "../catalog/presenter";
import { CatalogService } from "../catalog/catalog.service";
import { NEXT_STATUS, OrdersService } from "../orders/orders.service";
import { PaymentsService } from "../payments/payments.service";
import { ORDER_STATUS_LABEL } from "../common/labels";
import type { CouponDto, ListQueryDto, OrderStatusDto, ProductInputDto, StockDto, TaxonomyDto, UserUpdateDto } from "./dto";

const PER_PAGE = 20;
const SALES: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];
type Taxonomy = "category" | "brand" | "collection";

const unique = (e: unknown, what: string) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new ConflictException(`Ya existe ${what} con ese ${String((e.meta?.target as string[] | undefined)?.[0] ?? "valor")}`);
  }
  throw e;
};

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly payments: PaymentsService,
    private readonly catalog: CatalogService,
  ) {}

  private page<T>(items: T[], total: number, page: number) {
    return { items, total, page, perPage: PER_PAGE, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
  }

  // ------------------------------------------------------------ estadísticas

  async stats(days = 30) {
    const since = new Date(Date.now() - days * 86_400_000);
    since.setHours(0, 0, 0, 0);
    const [sales, allTime, byStatus, newCustomers, lowStock, top, pending, unread, salesRows] = await Promise.all([
      this.prisma.order.aggregate({ where: { status: { in: SALES }, createdAt: { gte: since } }, _sum: { total: true, discount: true }, _count: true }),
      this.prisma.order.aggregate({ where: { status: { in: SALES } }, _sum: { total: true }, _count: true }),
      this.prisma.order.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true }),
      this.prisma.user.count({ where: { role: "CUSTOMER", createdAt: { gte: since } } }),
      this.prisma.productVariant.count({ where: { stock: { lte: 3 }, product: { status: "ACTIVE" } } }),
      this.prisma.orderItem.groupBy({
        by: ["productId", "name"],
        where: { order: { status: { in: SALES }, createdAt: { gte: since } } },
        _sum: { quantity: true, total: true },
        orderBy: { _sum: { total: "desc" } },
        take: 8,
      }),
      this.prisma.order.count({ where: { OR: [{ status: "PAID" }, { status: "PROCESSING" }, { status: "PENDING_PAYMENT", paymentMethod: "COD" }] } }),
      this.prisma.contactMessage.count({ where: { handled: false } }),
      this.prisma.order.findMany({ where: { status: { in: SALES }, createdAt: { gte: since } }, select: { createdAt: true, total: true } }),
    ]);
    const series = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let d = new Date(since); d <= new Date(); d = new Date(d.getTime() + 86_400_000)) {
      const key = d.toISOString().slice(0, 10);
      series.set(key, { date: key, revenue: 0, orders: 0 });
    }
    for (const r of salesRows) {
      const s = series.get(r.createdAt.toISOString().slice(0, 10));
      if (s) {
        s.revenue += r.total;
        s.orders += 1;
      }
    }
    const count = sales._count;
    return {
      days,
      revenue: sales._sum.total ?? 0,
      orders: count,
      averageTicket: count ? Math.round((sales._sum.total ?? 0) / count) : 0,
      discounts: sales._sum.discount ?? 0,
      allTimeRevenue: allTime._sum.total ?? 0,
      allTimeOrders: allTime._count,
      newCustomers,
      lowStockVariants: lowStock,
      ordersToFulfill: pending,
      unreadMessages: unread,
      byStatus: byStatus.map((s) => ({ status: s.status, label: ORDER_STATUS_LABEL[s.status], count: s._count })),
      topProducts: top.map((t) => ({ productId: t.productId, name: t.name, units: t._sum.quantity ?? 0, revenue: t._sum.total ?? 0 })),
      series: [...series.values()],
      payments: this.payments.status(),
    };
  }

  // ---------------------------------------------------------------- productos

  async products(q: ListQueryDto) {
    const page = q.page ?? 1;
    const where: Prisma.ProductWhereInput = {
      ...(q.status && ["ACTIVE", "DRAFT", "ARCHIVED"].includes(q.status) ? { status: q.status as "ACTIVE" } : {}),
      ...(q.q ? { OR: [{ searchText: { contains: slugify(q.q).replace(/-/g, " ") } }, { variants: { some: { sku: { contains: q.q.toUpperCase() } } } }] } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        include: {
          category: { select: { name: true } },
          brand: { select: { name: true } },
          images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
          variants: { select: { stock: true } },
        },
      }),
    ]);
    return this.page(
      rows.map(({ variants, images, ...p }) => ({ ...p, image: images[0]?.url ?? null, stock: variants.reduce((n, v) => n + v.stock, 0), variantCount: variants.length })),
      total,
      page,
    );
  }

  async product(id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      include: { images: { orderBy: { position: "asc" } }, variants: { orderBy: [{ sizeOrder: "asc" }, { color: "asc" }] } },
    });
    if (!p) throw new NotFoundException("Producto no encontrado");
    return p;
  }

  private async validateProduct(dto: ProductInputDto) {
    if (dto.compareAtPrice && dto.compareAtPrice <= dto.price) throw new BadRequestException("El precio anterior debe ser mayor que el precio de venta");
    if (!dto.variants.length) throw new BadRequestException("Agrega al menos una talla/color");
    const keys = new Set(dto.variants.map((v) => `${v.size.toUpperCase()}|${v.color.toLowerCase()}`));
    if (keys.size !== dto.variants.length) throw new BadRequestException("Hay combinaciones de talla y color repetidas");
    const [cat, brand, col] = await Promise.all([
      this.prisma.category.findUnique({ where: { id: dto.categoryId } }),
      this.prisma.brand.findUnique({ where: { id: dto.brandId } }),
      dto.collectionId ? this.prisma.collection.findUnique({ where: { id: dto.collectionId } }) : null,
    ]);
    if (!cat) throw new BadRequestException("Categoría inválida");
    if (!brand) throw new BadRequestException("Marca inválida");
    if (dto.collectionId && !col) throw new BadRequestException("Colección inválida");
    return { cat, brand, col };
  }

  private productData(dto: ProductInputDto, names: { cat: string; brand: string; col?: string | null }) {
    const colors = [...new Set(dto.variants.map((v) => v.color))];
    const genderWord = { HOMBRE: "hombre", MUJER: "mujer", UNISEX: "unisex hombre mujer" }[dto.gender];
    return {
      name: dto.name,
      description: dto.description,
      details: (dto.details ?? []).map((d) => d.trim()).filter(Boolean),
      gender: dto.gender,
      categoryId: dto.categoryId,
      brandId: dto.brandId,
      collectionId: dto.collectionId ?? null,
      price: dto.price,
      compareAtPrice: dto.compareAtPrice ?? null,
      isNew: dto.isNew ?? false,
      isFeatured: dto.isFeatured ?? false,
      status: dto.status ?? "ACTIVE",
      searchText: buildSearchText([dto.name, names.brand, names.cat, names.col, genderWord, ...colors, dto.compareAtPrice ? "oferta" : ""]),
    };
  }

  /** SKU legible + 4 caracteres del hash del slug completo: dos productos con nombres parecidos no chocan. */
  private sku(slug: string, size: string, color: string) {
    const tag = createHash("sha256").update(slug).digest("hex").slice(0, 4);
    return `${slug.slice(0, 14)}-${tag}-${slugify(color).slice(0, 8)}-${slugify(size)}`.toUpperCase();
  }

  async createProduct(dto: ProductInputDto) {
    const { cat, brand, col } = await this.validateProduct(dto);
    const slug = dto.slug || (await this.freeSlug(slugify(dto.name)));
    try {
      return await this.prisma.product.create({
        data: {
          ...this.productData(dto, { cat: cat.name, brand: brand.name, col: col?.name }),
          slug,
          images: { create: dto.images.map((img, i) => ({ url: img.url, alt: img.alt || dto.name, color: img.color || null, position: i })) },
          variants: {
            create: dto.variants.map((v) => ({
              size: v.size,
              color: v.color,
              colorHex: v.colorHex.toLowerCase(),
              stock: v.stock,
              sizeOrder: sizeRank(v.size),
              sku: v.sku || this.sku(slug, v.size, v.color),
            })),
          },
        },
      });
    } catch (e) {
      return unique(e, "un producto o SKU");
    }
  }

  async updateProduct(id: string, dto: ProductInputDto) {
    const current = await this.product(id);
    const { cat, brand, col } = await this.validateProduct(dto);
    const slug = dto.slug || current.slug;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.product.update({ where: { id }, data: { ...this.productData(dto, { cat: cat.name, brand: brand.name, col: col?.name }), slug } });
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({ data: dto.images.map((img, i) => ({ productId: id, url: img.url, alt: img.alt || dto.name, color: img.color || null, position: i })) });
        // Variantes: se actualizan por talla+color para conservar su id (carritos abiertos).
        const keep: string[] = [];
        for (const v of dto.variants) {
          const existing = current.variants.find((x) => (v.id && x.id === v.id) || (x.size === v.size && x.color === v.color));
          const data = { size: v.size, color: v.color, colorHex: v.colorHex.toLowerCase(), stock: v.stock, sizeOrder: sizeRank(v.size), sku: v.sku || existing?.sku || this.sku(slug, v.size, v.color) };
          if (existing) {
            await tx.productVariant.update({ where: { id: existing.id }, data });
            keep.push(existing.id);
          } else {
            keep.push((await tx.productVariant.create({ data: { ...data, productId: id } })).id);
          }
        }
        await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keep } } });
        return tx.product.findUniqueOrThrow({ where: { id }, include: { images: true, variants: true } });
      });
    } catch (e) {
      return unique(e, "un producto o SKU");
    }
  }

  /** Si el producto tiene pedidos se archiva (el historial lo necesita); si no, se borra. */
  async deleteProduct(id: string) {
    await this.product(id);
    const used = await this.prisma.orderItem.count({ where: { productId: id } });
    if (used) {
      await this.prisma.product.update({ where: { id }, data: { status: "ARCHIVED" } });
      return { archived: true };
    }
    await this.prisma.product.delete({ where: { id } });
    return { deleted: true };
  }

  private async freeSlug(base: string) {
    let slug = base || "producto";
    for (let i = 2; await this.prisma.product.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${base}-${i}`;
    return slug;
  }

  // ---------------------------------------------- categorías, marcas, colecciones

  private model(kind: Taxonomy) {
    return this.prisma[kind] as unknown as {
      findMany: (a: unknown) => Promise<unknown[]>;
      create: (a: unknown) => Promise<unknown>;
      update: (a: unknown) => Promise<unknown>;
      delete: (a: unknown) => Promise<unknown>;
    };
  }

  taxonomy(kind: Taxonomy) {
    return this.model(kind).findMany({
      orderBy: kind === "brand" ? { name: "asc" } : { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    });
  }

  private taxonomyData(kind: Taxonomy, dto: TaxonomyDto) {
    const base = { name: dto.name, slug: dto.slug || slugify(dto.name), description: dto.description ?? null };
    if (kind === "brand") return base;
    if (kind === "category") return { ...base, image: dto.image ?? null, sortOrder: dto.sortOrder ?? 0 };
    return { ...base, image: dto.image ?? null, sortOrder: dto.sortOrder ?? 0, featured: dto.featured ?? false };
  }

  async createTaxonomy(kind: Taxonomy, dto: TaxonomyDto) {
    try {
      return await this.model(kind).create({ data: this.taxonomyData(kind, dto) });
    } catch (e) {
      return unique(e, "un registro");
    }
  }

  async updateTaxonomy(kind: Taxonomy, id: string, dto: TaxonomyDto) {
    try {
      return await this.model(kind).update({ where: { id }, data: this.taxonomyData(kind, dto) });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") throw new NotFoundException();
      return unique(e, "un registro");
    }
  }

  async deleteTaxonomy(kind: Taxonomy, id: string) {
    if (kind !== "collection") {
      const n = await this.prisma.product.count({ where: kind === "category" ? { categoryId: id } : { brandId: id } });
      if (n) throw new ConflictException(`No se puede eliminar: tiene ${n} producto(s). Muévelos primero.`);
    }
    try {
      await this.model(kind).delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") throw new NotFoundException();
      throw e;
    }
  }

  // --------------------------------------------------------------- inventario

  async inventory(q: ListQueryDto) {
    const page = q.page ?? 1;
    const where: Prisma.ProductVariantWhereInput = {
      product: { status: { not: "ARCHIVED" }, ...(q.q ? { searchText: { contains: slugify(q.q).replace(/-/g, " ") } } : {}) },
      ...(q.low ? { stock: { lte: 3 } } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.productVariant.count({ where }),
      this.prisma.productVariant.findMany({
        where,
        orderBy: [{ stock: "asc" }, { product: { name: "asc" } }, { sizeOrder: "asc" }],
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        include: { product: { select: { id: true, name: true, slug: true, isDemo: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } } } },
      }),
    ]);
    return this.page(
      rows.map((v) => ({ id: v.id, sku: v.sku, size: v.size, color: v.color, colorHex: v.colorHex, stock: v.stock, product: { id: v.product.id, name: v.product.name, slug: v.product.slug, isDemo: v.product.isDemo, image: v.product.images[0]?.url ?? null } })),
      total,
      page,
    );
  }

  async setStock(variantId: string, dto: StockDto) {
    if (dto.stock === undefined && dto.delta === undefined) throw new BadRequestException("Indica stock o delta");
    const v = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!v) throw new NotFoundException("Variante no encontrada");
    const stock = dto.stock ?? Math.max(0, v.stock + (dto.delta ?? 0));
    return this.prisma.productVariant.update({ where: { id: variantId }, data: { stock }, select: { id: true, stock: true } });
  }

  // ------------------------------------------------------------------ pedidos

  async orderList(q: ListQueryDto) {
    const page = q.page ?? 1;
    const term = q.q?.trim();
    const where: Prisma.OrderWhereInput = {
      ...(q.status && q.status in NEXT_STATUS ? { status: q.status as OrderStatus } : {}),
      ...(term
        ? { OR: [{ number: { contains: term.toUpperCase() } }, { email: { contains: term.toLowerCase() } }, { lastName: { contains: term, mode: "insensitive" } }, { phone: { contains: term } }] }
        : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        select: {
          id: true, number: true, createdAt: true, firstName: true, lastName: true, email: true, city: true, total: true, status: true,
          paymentMethod: true, paymentStatus: true, shippingMethod: true, _count: { select: { items: true } },
        },
      }),
    ]);
    return this.page(rows.map((r) => ({ ...r, statusLabel: ORDER_STATUS_LABEL[r.status] })), total, page);
  }

  async order(id: string) {
    const o = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true, events: { orderBy: { createdAt: "asc" } }, user: { select: { id: true, email: true } } },
    });
    if (!o) throw new NotFoundException("Pedido no encontrado");
    const { accessTokenHash: _h, ...rest } = o;
    return { ...rest, statusLabel: ORDER_STATUS_LABEL[o.status], nextStatuses: NEXT_STATUS[o.status].map((s) => ({ status: s, label: ORDER_STATUS_LABEL[s] })) };
  }

  async orderStatus(id: string, dto: OrderStatusDto, actorId: string) {
    await this.orders.changeStatus(id, dto.status, { actorId, message: dto.message, trackingNumber: dto.trackingNumber, carrier: dto.carrier });
    return this.order(id);
  }

  // ----------------------------------------------------------------- usuarios

  async users(q: ListQueryDto) {
    const page = q.page ?? 1;
    const where: Prisma.UserWhereInput = q.q
      ? { OR: [{ email: { contains: q.q.toLowerCase() } }, { firstName: { contains: q.q, mode: "insensitive" } }, { lastName: { contains: q.q, mode: "insensitive" } }] }
      : {};
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        select: { id: true, email: true, firstName: true, lastName: true, phone: true, role: true, status: true, createdAt: true, lastLoginAt: true, _count: { select: { orders: true } } },
      }),
    ]);
    return this.page(rows, total, page);
  }

  async updateUser(id: string, dto: UserUpdateDto, actorId: string) {
    if (id === actorId && (dto.role === "CUSTOMER" || dto.status === "SUSPENDED")) throw new BadRequestException("No puedes quitarte el acceso a ti mismo");
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw new NotFoundException("Usuario no encontrado");
    const updated = await this.prisma.user.update({ where: { id }, data: dto, select: { id: true, email: true, role: true, status: true } });
    // Suspender o cambiar el rol cierra sus sesiones.
    if (dto.status === "SUSPENDED" || (dto.role && dto.role !== u.role)) {
      await this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "admin_change" } });
    }
    return updated;
  }

  // ------------------------------------------------------------------ cupones

  coupons() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  }

  private couponData(dto: CouponDto) {
    if (dto.type === "PERCENT" && dto.value > 90) throw new BadRequestException("El porcentaje máximo es 90%");
    if (dto.startsAt && dto.endsAt && new Date(dto.endsAt) <= new Date(dto.startsAt)) throw new BadRequestException("La fecha final debe ser posterior a la inicial");
    return {
      code: dto.code,
      description: dto.description ?? null,
      type: dto.type,
      value: dto.value,
      minSubtotal: dto.minSubtotal ?? 0,
      maxUses: dto.maxUses ?? null,
      startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
      endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
      active: dto.active ?? true,
    };
  }

  async createCoupon(dto: CouponDto) {
    try {
      return await this.prisma.coupon.create({ data: this.couponData(dto) });
    } catch (e) {
      return unique(e, "un cupón");
    }
  }

  async updateCoupon(id: string, dto: CouponDto) {
    try {
      return await this.prisma.coupon.update({ where: { id }, data: this.couponData(dto) });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") throw new NotFoundException();
      return unique(e, "un cupón");
    }
  }

  async deleteCoupon(id: string) {
    await this.prisma.coupon.deleteMany({ where: { id } });
  }

  // ------------------------------------------------------- reseñas y mensajes

  async reviews(q: ListQueryDto) {
    const page = q.page ?? 1;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.review.count(),
      this.prisma.review.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { product: { select: { name: true, slug: true } } } }),
    ]);
    return this.page(rows, total, page);
  }

  async hideReview(id: string, hidden: boolean) {
    const r = await this.prisma.review.update({ where: { id }, data: { hidden } }).catch(() => null);
    if (!r) throw new NotFoundException();
    await this.catalog.refreshRating(r.productId);
    return r;
  }

  async messages(q: ListQueryDto) {
    const page = q.page ?? 1;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.contactMessage.count(),
      this.prisma.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    ]);
    return this.page(rows, total, page);
  }

  async markMessage(id: string, handled: boolean) {
    return this.prisma.contactMessage.update({ where: { id }, data: { handled } });
  }
}
