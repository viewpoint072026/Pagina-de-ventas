import { DISHES, CATEGORIES } from "../src/scripts/demo-content";
import { removeDemo, seed } from "../src/scripts/seed";
import { boot, type Ctx } from "./helpers";

describe("Contenido de demostración (e2e)", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot({ seed: false });
  });
  afterAll(async () => ctx.app.close());

  it("cumple el plan: 60 platos en 10 categorías, todo traducido al inglés", () => {
    expect(DISHES).toHaveLength(60);
    expect(CATEGORIES).toHaveLength(10);
    expect(new Set(DISHES.map((d) => d.slug)).size).toBe(60);
    for (const d of DISHES) {
      expect(d.nameEn && d.descriptionEn).toBeTruthy();
      expect(CATEGORIES.some((c) => c.slug === d.category)).toBe(true);
      expect(d.price % 100).toBe(0);
    }
  });

  it("es idempotente y marca todo como demo", async () => {
    await seed(ctx.prisma, { quiet: true });
    await seed(ctx.prisma, { quiet: true });
    const p = ctx.prisma;
    expect(await p.dish.count()).toBe(60);
    expect(await p.dish.count({ where: { isDemo: false } })).toBe(0);
    expect(await p.location.count()).toBe(2);
    expect(await p.location.count({ where: { isMain: true } })).toBe(1);
    expect(await p.tastingMenu.count()).toBe(1);
    expect(await p.tastingCourse.count()).toBe(7);
    expect(await p.event.count()).toBe(4);
    expect(await p.teamMember.count()).toBe(3);
    expect(await p.review.count()).toBe(25);
    expect(await p.coupon.findMany({ select: { code: true }, orderBy: { code: "asc" } })).toEqual([{ code: "BIENVENIDA10" }, { code: "RECOGEENTIENDA" }]);
    expect(await p.reservation.count()).toBe(10);
    const burger = await p.dish.findUniqueOrThrow({ where: { slug: "hamburguesa-lena" }, include: { modifierGroups: { include: { options: true } } } });
    expect(burger.modifierGroups.map((g) => g.name)).toEqual(["Término de la carne", "Adiciones", "Sin…", "Acompañante"]);
    // La bandeja paisa solo se vende en Medellín.
    const bandeja = await p.dish.findUniqueOrThrow({ where: { slug: "bandeja-paisa" }, include: { locations: { include: { location: true } } } });
    expect(bandeja.locations.map((l) => l.location.slug)).toEqual(["medellin"]);
  });

  it("no pisa la configuración guardada desde el panel", async () => {
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { name: "Mi Restaurante", isDemo: false } });
    await seed(ctx.prisma, { quiet: true });
    expect((await ctx.prisma.restaurantSettings.findUniqueOrThrow({ where: { id: 1 } })).name).toBe("Mi Restaurante");
  });

  it("--remove-demo borra el contenido demo y conserva lo real", async () => {
    const cat = await ctx.prisma.menuCategory.findUniqueOrThrow({ where: { slug: "postres" } });
    await ctx.prisma.dish.create({ data: { slug: "postre-real", categoryId: cat.id, name: "Postre real", description: "De la carta real", price: 10_000 } });
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    await removeDemo(ctx.prisma);
    log.mockRestore();
    expect(await ctx.prisma.dish.findMany({ select: { slug: true } })).toEqual([{ slug: "postre-real" }]);
    // La categoría con un plato real se conserva; las demás se borran.
    expect(await ctx.prisma.menuCategory.findMany({ select: { slug: true } })).toEqual([{ slug: "postres" }]);
    expect(await ctx.prisma.order.count()).toBe(0);
    expect(await ctx.prisma.review.count()).toBe(0);
    // La sede principal se conserva para editarla en el panel; la secundaria se borra.
    expect((await ctx.prisma.location.findMany({ select: { slug: true } })).map((l) => l.slug)).toEqual(["chapinero"]);
  });
});
