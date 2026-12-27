import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type Dish, type DishLocation, type Location, type MenuCategory, type ModifierGroup, type ModifierOption, type TastingCourse, type TastingMenu } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { tr, type Lang } from "../restaurant/restaurant.service";
import { normalize, slugify } from "../common/text";
import type { CategoryDto, DishDto, DishListDto, DishStatusDto, ModifierGroupDto, TastingMenuDto } from "./dto";
import { currentService, effectiveServices, SERVICE_WINDOWS, soldOutUntil } from "./services";

/** Cuántos platos muestra «Más pedidos». */
const POPULAR_COUNT = 8;

type DishWithLocations = Dish & { locations: (DishLocation & { location: Pick<Location, "slug"> })[] };

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- carta pública

  /**
   * La carta completa en el idioma pedido: categorías activas con sus platos activos, platos más
   * pedidos, plato del mes y menús de degustación. Incluye la disponibilidad por sede de cada plato
   * para que el sitio filtre por sede sin pedir otra vez a la API.
   */
  async menu(lang: Lang, now = new Date()) {
    const [categories, tasting, locations] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          dishes: {
            where: { active: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            include: { locations: { include: { location: { select: { slug: true } } } }, _count: { select: { modifierGroups: true } } },
          },
        },
      }),
      this.prisma.tastingMenu.findMany({ where: { active: true }, orderBy: { createdAt: "asc" }, include: { courses: { orderBy: { position: "asc" } } } }),
      this.prisma.location.findMany({ where: { active: true }, orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }, { name: "asc" }], select: { slug: true, name: true, city: true } }),
    ]);

    const list = categories
      .filter((c) => c.dishes.length)
      .map((c) => ({
        slug: c.slug,
        name: tr(c.name, c.nameEn, lang),
        description: c.description ? tr(c.description, c.descriptionEn, lang) : null,
        image: c.image,
        services: c.services,
        dishes: c.dishes.map((d) => ({ ...this.card(d, c, lang, now), hasOptions: d._count.modifierGroups > 0 })),
      }));
    const all = list.flatMap((c) => c.dishes);
    const popular = [...all].filter((d) => !d.soldOut).sort((a, b) => b.soldCount - a.soldCount).slice(0, POPULAR_COUNT).map((d) => d.slug);
    const dishOfMonth = all.find((d) => d.isDishOfMonth)?.slug ?? null;

    return {
      currentService: currentService(now),
      serviceWindows: SERVICE_WINDOWS,
      locations,
      categories: list.map((c) => ({ ...c, dishes: c.dishes.map(({ soldCount: _s, ...d }) => ({ ...d, popular: popular.includes(d.slug) })) })),
      popular,
      dishOfMonth,
      tastingMenus: tasting.map((m) => this.presentTasting(m, lang)),
    };
  }

  /** Ficha pública de un plato: modificadores, sedes donde se vende y otros platos de la categoría. */
  async dish(slug: string, lang: Lang, now = new Date()) {
    const d = await this.prisma.dish.findUnique({
      where: { slug },
      include: {
        category: true,
        locations: { include: { location: { select: { slug: true, name: true, active: true } } } },
        modifierGroups: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } },
      },
    });
    if (!d || !d.active || !d.category.active) throw new NotFoundException("Plato no encontrado");
    const [related, allLocations] = await Promise.all([
      this.prisma.dish.findMany({
        where: { categoryId: d.categoryId, active: true, id: { not: d.id } },
        orderBy: [{ soldCount: "desc" }],
        take: 4,
        include: { locations: { include: { location: { select: { slug: true } } } } },
      }),
      this.prisma.location.findMany({ where: { active: true }, orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }], select: { slug: true, name: true } }),
    ]);
    const { soldCount: _s, ...card } = this.card(d, d.category, lang, now);
    const onlyAt = d.locations.filter((l) => l.location.active);
    return {
      ...card,
      updatedAt: d.updatedAt,
      category: { slug: d.category.slug, name: tr(d.category.name, d.category.nameEn, lang) },
      availableAt: onlyAt.length ? onlyAt.map((l) => ({ slug: l.location.slug, name: l.location.name })) : allLocations,
      modifierGroups: d.modifierGroups.map((g) => this.presentGroup(g, lang)),
      related: related.map((r) => {
        const { soldCount: _r, ...c } = this.card(r, d.category, lang, now);
        return c;
      }),
    };
  }

  /** Favoritos del cliente que siguen en la carta, el más reciente primero. */
  async favorites(userId: string, lang: Lang, now = new Date()) {
    const rows = await this.prisma.favoriteDish.findMany({
      where: { userId, dish: { active: true, category: { active: true } } },
      orderBy: { createdAt: "desc" },
      include: { dish: { include: { category: true, locations: { include: { location: { select: { slug: true } } } } } } },
    });
    return rows.map(({ dish }) => {
      const { soldCount: _s, ...card } = this.card(dish, dish.category, lang, now);
      return card;
    });
  }

  /** Slugs públicos (sitemap y páginas estáticas). */
  async slugs() {
    const dishes = await this.prisma.dish.findMany({ where: { active: true, category: { active: true } }, select: { slug: true, updatedAt: true }, orderBy: { sortOrder: "asc" } });
    return dishes.map((d) => ({ slug: d.slug, updatedAt: d.updatedAt }));
  }

  private card(d: DishWithLocations, c: Pick<MenuCategory, "slug" | "services">, lang: Lang, now: Date) {
    return {
      slug: d.slug,
      category: c.slug,
      name: tr(d.name, d.nameEn, lang),
      description: tr(d.description, d.descriptionEn, lang),
      price: d.price,
      image: d.image,
      tags: d.tags,
      allergens: d.allergens,
      services: effectiveServices(d.services, c.services),
      calories: d.calories,
      isDishOfMonth: d.isDishOfMonth,
      soldOut: Boolean(d.soldOutUntil && d.soldOutUntil > now),
      /** Sedes donde se vende (vacío = todas). */
      onlyAt: d.locations.map((l) => l.location.slug),
      /** Precio propio por sede. */
      prices: Object.fromEntries(d.locations.filter((l) => l.price != null).map((l) => [l.location.slug, l.price!])),
      soldCount: d.soldCount,
    };
  }

  private presentGroup(g: ModifierGroup & { options: ModifierOption[] }, lang: Lang) {
    return {
      id: g.id,
      name: tr(g.name, g.nameEn, lang),
      minSelect: g.minSelect,
      maxSelect: g.maxSelect,
      options: g.options.map((o) => ({ id: o.id, name: tr(o.name, o.nameEn, lang), priceDelta: o.priceDelta, isDefault: o.isDefault })),
    };
  }

  private presentTasting(m: TastingMenu & { courses: TastingCourse[] }, lang: Lang) {
    return {
      slug: m.slug,
      name: tr(m.name, m.nameEn, lang),
      description: tr(m.description, m.descriptionEn, lang),
      price: m.price,
      pairingPrice: m.pairingPrice,
      courses: m.courses.map((c) => ({
        position: c.position,
        name: tr(c.name, c.nameEn, lang),
        description: tr(c.description, c.descriptionEn, lang),
        pairing: c.pairing ? tr(c.pairing, c.pairingEn, lang) : null,
      })),
    };
  }

  // ---------------------------------------------------------------- categorías (panel)

  categories() {
    return this.prisma.menuCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { dishes: true } } } });
  }

  async createCategory(dto: CategoryDto) {
    const sortOrder = ((await this.prisma.menuCategory.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? -1) + 1;
    return this.unique("categoría", () => this.prisma.menuCategory.create({ data: { ...dto, slug: dto.slug || slugify(dto.name), sortOrder } }));
  }

  async updateCategory(id: string, dto: CategoryDto) {
    await this.ensure("menuCategory", id);
    return this.unique("categoría", () => this.prisma.menuCategory.update({ where: { id }, data: { ...dto, slug: dto.slug || slugify(dto.name), isDemo: false } }));
  }

  /** Solo se borra una categoría vacía: así no quedan platos huérfanos. */
  async deleteCategory(id: string) {
    const c = await this.prisma.menuCategory.findUnique({ where: { id }, include: { _count: { select: { dishes: true } } } });
    if (!c) throw new NotFoundException("Categoría no encontrada");
    if (c._count.dishes) throw new ConflictException("La categoría tiene platos: muévelos a otra categoría o desactívala");
    await this.prisma.menuCategory.delete({ where: { id } });
  }

  /** Orden de la carta: los ids en el orden deseado. */
  async reorderCategories(ids: string[]) {
    const found = await this.prisma.menuCategory.count({ where: { id: { in: ids } } });
    if (found !== ids.length) throw new BadRequestException("Alguna categoría no existe");
    await this.prisma.$transaction(ids.map((id, i) => this.prisma.menuCategory.update({ where: { id }, data: { sortOrder: i } })));
    return this.categories();
  }

  // ---------------------------------------------------------------- platos (panel)

  async dishes(q: DishListDto) {
    const now = new Date();
    const where: Prisma.DishWhereInput = {
      categoryId: q.category,
      ...(q.status === "active" && { active: true }),
      ...(q.status === "inactive" && { active: false }),
      ...(q.status === "soldOut" && { soldOutUntil: { gt: now } }),
    };
    const rows = await this.prisma.dish.findMany({
      where,
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true, slug: true, name: true, nameEn: true, price: true, image: true, tags: true, active: true, isDishOfMonth: true, soldOutUntil: true, soldCount: true, isDemo: true,
        categoryId: true, category: { select: { name: true } }, _count: { select: { locations: true, modifierGroups: true } },
      },
    });
    const term = q.q ? normalize(q.q) : "";
    return rows
      .filter((d) => !term || normalize(`${d.name} ${d.nameEn ?? ""} ${d.slug}`).includes(term))
      .map(({ soldOutUntil: until, ...d }) => ({ ...d, soldOut: Boolean(until && until > now), soldOutUntil: until && until > now ? until : null }));
  }

  async adminDish(id: string) {
    const d = await this.prisma.dish.findUnique({
      where: { id },
      include: {
        locations: true,
        modifierGroups: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } },
      },
    });
    if (!d) throw new NotFoundException("Plato no encontrado");
    return { ...d, soldOut: Boolean(d.soldOutUntil && d.soldOutUntil > new Date()) };
  }

  async createDish(dto: DishDto) {
    await this.validateDish(dto);
    const sortOrder = ((await this.prisma.dish.aggregate({ where: { categoryId: dto.categoryId }, _max: { sortOrder: true } }))._max.sortOrder ?? -1) + 1;
    const created = await this.unique("plato", () =>
      this.prisma.$transaction(async (tx) => {
        if (dto.isDishOfMonth) await tx.dish.updateMany({ where: { isDishOfMonth: true }, data: { isDishOfMonth: false } });
        return tx.dish.create({ data: { ...this.dishData(dto), sortOrder, locations: { create: dto.locations }, modifierGroups: { create: groupsData(dto.modifierGroups) } } });
      }),
    );
    return this.adminDish(created.id);
  }

  /** Reemplaza todo el plato, incluidos sus modificadores y sedes. Editar un plato de demostración lo vuelve real. */
  async updateDish(id: string, dto: DishDto) {
    const current = await this.prisma.dish.findUnique({ where: { id }, select: { categoryId: true, sortOrder: true } });
    if (!current) throw new NotFoundException("Plato no encontrado");
    await this.validateDish(dto);
    let sortOrder = current.sortOrder;
    if (current.categoryId !== dto.categoryId) {
      sortOrder = ((await this.prisma.dish.aggregate({ where: { categoryId: dto.categoryId }, _max: { sortOrder: true } }))._max.sortOrder ?? -1) + 1;
    }
    await this.unique("plato", () =>
      this.prisma.$transaction(async (tx) => {
        if (dto.isDishOfMonth) await tx.dish.updateMany({ where: { isDishOfMonth: true, id: { not: id } }, data: { isDishOfMonth: false } });
        await tx.modifierGroup.deleteMany({ where: { dishId: id } });
        await tx.dishLocation.deleteMany({ where: { dishId: id } });
        return tx.dish.update({
          where: { id },
          data: { ...this.dishData(dto), sortOrder, isDemo: false, locations: { create: dto.locations }, modifierGroups: { create: groupsData(dto.modifierGroups) } },
        });
      }),
    );
    return this.adminDish(id);
  }

  /** Cambios rápidos desde la lista: visible, «agotado hoy» y plato del mes. */
  async setDishStatus(id: string, dto: DishStatusDto) {
    await this.ensure("dish", id);
    await this.prisma.$transaction(async (tx) => {
      if (dto.isDishOfMonth) await tx.dish.updateMany({ where: { isDishOfMonth: true, id: { not: id } }, data: { isDishOfMonth: false } });
      await tx.dish.update({
        where: { id },
        data: {
          active: dto.active,
          isDishOfMonth: dto.isDishOfMonth,
          soldOutUntil: dto.soldOut === undefined ? undefined : dto.soldOut ? soldOutUntil() : null,
        },
      });
    });
    return this.adminDish(id);
  }

  /** Los pedidos guardan nombre y precio del plato, así que borrarlo no altera el historial. */
  async deleteDish(id: string) {
    const { count } = await this.prisma.dish.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException("Plato no encontrado");
  }

  private dishData(dto: DishDto) {
    return {
      categoryId: dto.categoryId,
      slug: dto.slug || slugify(dto.name),
      name: dto.name,
      nameEn: dto.nameEn ?? null,
      description: dto.description,
      descriptionEn: dto.descriptionEn ?? null,
      price: dto.price,
      image: dto.image ?? null,
      tags: dto.tags,
      allergens: dto.allergens,
      services: dto.services,
      calories: dto.calories ?? null,
      isDishOfMonth: dto.isDishOfMonth,
      active: dto.active,
    };
  }

  private async validateDish(dto: DishDto) {
    await this.ensure("menuCategory", dto.categoryId, "La categoría no existe");
    const ids = dto.locations.map((l) => l.locationId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException("Una sede aparece dos veces en la disponibilidad");
    if (ids.length && (await this.prisma.location.count({ where: { id: { in: ids } } })) !== ids.length) throw new BadRequestException("Alguna sede no existe");
    if (dto.tags.includes("VEGANO") && dto.allergens.some((a) => a === "LACTEOS" || a === "HUEVO" || a === "PESCADO" || a === "MARISCOS")) {
      throw new BadRequestException("Un plato vegano no puede tener lácteos, huevo, pescado ni mariscos entre sus alérgenos");
    }
    for (const g of dto.modifierGroups) {
      const err = groupError(g);
      if (err) throw new BadRequestException(`«${g.name}»: ${err}`);
    }
  }

  // ---------------------------------------------------------------- degustación (panel)

  tastingMenus() {
    return this.prisma.tastingMenu.findMany({ orderBy: { createdAt: "asc" }, include: { courses: { orderBy: { position: "asc" } } } });
  }

  createTasting(dto: TastingMenuDto) {
    const { courses, ...data } = dto;
    return this.unique("menú de degustación", () =>
      this.prisma.tastingMenu.create({
        data: { ...data, slug: dto.slug || slugify(dto.name), courses: { create: courses.map((c, i) => ({ ...c, position: i + 1 })) } },
        include: { courses: { orderBy: { position: "asc" } } },
      }),
    );
  }

  async updateTasting(id: string, dto: TastingMenuDto) {
    await this.ensure("tastingMenu", id);
    const { courses, ...data } = dto;
    return this.unique("menú de degustación", () =>
      this.prisma.$transaction(async (tx) => {
        await tx.tastingCourse.deleteMany({ where: { menuId: id } });
        return tx.tastingMenu.update({
          where: { id },
          data: { ...data, slug: dto.slug || slugify(dto.name), isDemo: false, courses: { create: courses.map((c, i) => ({ ...c, position: i + 1 })) } },
          include: { courses: { orderBy: { position: "asc" } } },
        });
      }),
    );
  }

  async deleteTasting(id: string) {
    const { count } = await this.prisma.tastingMenu.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException("Menú de degustación no encontrado");
  }

  // ---------------------------------------------------------------- utilidades

  private async ensure(model: "menuCategory" | "dish" | "tastingMenu", id: string, message?: string) {
    const delegate = this.prisma[model] as unknown as { findUnique: (a: { where: { id: string }; select: { id: true } }) => Promise<unknown> };
    if (!(await delegate.findUnique({ where: { id }, select: { id: true } }))) {
      throw new NotFoundException(message ?? { menuCategory: "Categoría no encontrada", dish: "Plato no encontrado", tastingMenu: "Menú de degustación no encontrado" }[model]);
    }
  }

  private async unique<T>(what: string, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictException(`Ya existe un(a) ${what} con ese identificador: cambia el nombre o el identificador`);
      throw e;
    }
  }
}

/** Reglas de un grupo de opciones (término de la carne, adiciones…). Devuelve el error o null. */
export function groupError(g: Pick<ModifierGroupDto, "minSelect" | "maxSelect" | "options">): string | null {
  if (!g.options.length) return "agrega al menos una opción";
  if (g.minSelect > g.maxSelect) return "el mínimo no puede ser mayor que el máximo";
  if (g.maxSelect > g.options.length) return "el máximo no puede superar el número de opciones";
  if (g.options.filter((o) => o.isDefault).length > g.maxSelect) return "hay más opciones por defecto que el máximo permitido";
  const names = g.options.map((o) => normalize(o.name));
  if (new Set(names).size !== names.length) return "hay opciones repetidas";
  return null;
}

const groupsData = (groups: ModifierGroupDto[]) =>
  groups.map((g, gi) => ({
    name: g.name,
    nameEn: g.nameEn ?? null,
    minSelect: g.minSelect,
    maxSelect: g.maxSelect,
    sortOrder: gi,
    options: { create: g.options.map((o, oi) => ({ name: o.name, nameEn: o.nameEn ?? null, priceDelta: o.priceDelta, isDefault: o.isDefault, sortOrder: oi })) },
  }));
