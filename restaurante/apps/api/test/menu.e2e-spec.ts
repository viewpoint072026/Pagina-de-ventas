import { boot, bearer, signup, type Ctx } from "./helpers";

describe("Menú: carta pública y administración (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  let customer: string;
  let categoryId: string;
  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
    customer = (await signup(ctx)).token;
    categoryId = (await ctx.prisma.menuCategory.findUniqueOrThrow({ where: { slug: "platos-fuertes" } })).id;
  });
  afterAll(async () => ctx.app.close());

  const dishBody = (over: Record<string, unknown> = {}) => ({
    categoryId,
    name: "Lomo al rescoldo",
    nameEn: "Ember-roasted tenderloin",
    description: "Lomo de res cocinado entre brasas con chimichurri.",
    descriptionEn: "",
    price: 58_000,
    image: "",
    tags: ["SIN_GLUTEN", "NUEVO"],
    allergens: [],
    services: ["CENA"],
    calories: "",
    isDishOfMonth: false,
    active: true,
    locations: [],
    modifierGroups: [
      { name: "Término", nameEn: "Doneness", minSelect: 1, maxSelect: 1, options: [{ name: "Medio", nameEn: "Medium", priceDelta: 0, isDefault: true }, { name: "Bien asado", priceDelta: 0, isDefault: false }] },
    ],
    ...over,
  });

  it("entrega la carta en los dos idiomas con más pedidos, plato del mes y degustación", async () => {
    const es = await ctx.http().get("/menu").expect(200);
    expect(es.body.categories).toHaveLength(10);
    expect(es.body.categories.flatMap((c: { dishes: unknown[] }) => c.dishes)).toHaveLength(60);
    expect(es.body.popular).toHaveLength(8);
    expect(es.body.dishOfMonth).toBe("punta-de-anca");
    expect(es.body.tastingMenus[0].courses).toHaveLength(7);
    expect(["CAFE", "ALMUERZO", "CENA"]).toContain(es.body.currentService);
    expect(es.body.locations.map((l: { slug: string }) => l.slug)).toEqual(expect.arrayContaining(["chapinero", "medellin"]));

    const dishes = es.body.categories.flatMap((c: { dishes: { slug: string }[] }) => c.dishes);
    const ajiaco = dishes.find((d: { slug: string }) => d.slug === "ajiaco-santafereno");
    expect(ajiaco.onlyAt).toEqual(["chapinero"]);
    const pulpo = dishes.find((d: { slug: string }) => d.slug === "pulpo-a-la-brasa");
    expect(pulpo.soldOut).toBe(true);
    expect(pulpo.services).toEqual(["CENA"]);
    expect(dishes[0]).not.toHaveProperty("soldCount");

    const en = await ctx.http().get("/menu?lang=en").expect(200);
    expect(en.body.categories[0].name).toBe("Coffee");
    expect(en.body.tastingMenus[0].courses[0].name).toBe("Ash-baked arepa");
    await ctx.http().get("/menu?lang=fr").expect(400);
  });

  it("muestra la ficha de un plato con modificadores, sedes y relacionados", async () => {
    const res = await ctx.http().get("/menu/dishes/hamburguesa-lena?lang=en").expect(200);
    expect(res.body.name).toBe("Leña burger");
    expect(res.body.category).toEqual({ slug: "hamburguesas-y-bowls", name: "Burgers and bowls" });
    expect(res.body.modifierGroups.map((g: { name: string }) => g.name)).toEqual(["Doneness", "Add-ons", "Without…", "Side"]);
    expect(res.body.related).toHaveLength(4);
    expect(res.body.availableAt).toHaveLength(2);
    const ajiaco = await ctx.http().get("/menu/dishes/ajiaco-santafereno").expect(200);
    expect(ajiaco.body.availableAt).toEqual([{ slug: "chapinero", name: expect.any(String) }]);
    await ctx.http().get("/menu/dishes/no-existe").expect(404);
    const slugs = await ctx.http().get("/menu/slugs").expect(200);
    expect(slugs.body).toHaveLength(60);
  });

  it("solo los administradores gestionan el menú", async () => {
    await ctx.http().get("/admin/menu/dishes").expect(401);
    await ctx.http().get("/admin/menu/dishes").set(bearer(customer)).expect(403);
    await ctx.http().post("/admin/menu/categories").set(bearer(customer)).send({ name: "X", services: [], active: true }).expect(403);
  });

  it("crea, edita y borra un plato con sus modificadores y disponibilidad por sede", async () => {
    const created = await ctx.http().post("/admin/menu/dishes").set(bearer(admin)).send(dishBody()).expect(201);
    expect(created.body.slug).toBe("lomo-al-rescoldo");
    expect(created.body.modifierGroups[0].options).toHaveLength(2);
    expect(created.body.isDemo).toBe(false);

    const dup = await ctx.http().post("/admin/menu/dishes").set(bearer(admin)).send(dishBody()).expect(409);
    expect(dup.body.message).toMatch(/identificador/);

    const chapinero = await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "chapinero" } });
    const updated = await ctx.http()
      .put(`/admin/menu/dishes/${created.body.id}`)
      .set(bearer(admin))
      .send(dishBody({ price: 61_000, isDishOfMonth: true, locations: [{ locationId: chapinero.id, price: 64_000 }], modifierGroups: [] }))
      .expect(200);
    expect(updated.body.price).toBe(61_000);
    expect(updated.body.modifierGroups).toHaveLength(0);
    expect(updated.body.locations).toEqual([expect.objectContaining({ locationId: chapinero.id, price: 64_000 })]);

    // Solo hay un plato del mes.
    const menu = await ctx.http().get("/menu").expect(200);
    expect(menu.body.dishOfMonth).toBe("lomo-al-rescoldo");
    const lomo = menu.body.categories.flatMap((c: { dishes: { slug: string }[] }) => c.dishes).find((d: { slug: string }) => d.slug === "lomo-al-rescoldo");
    expect(lomo.prices).toEqual({ chapinero: 64_000 });
    expect(await ctx.prisma.dish.count({ where: { isDishOfMonth: true } })).toBe(1);

    await ctx.http().delete(`/admin/menu/dishes/${created.body.id}`).set(bearer(admin)).expect(204);
    await ctx.http().get("/menu/dishes/lomo-al-rescoldo").expect(404);
  });

  it("valida modificadores, alérgenos y categoría", async () => {
    const bad = (over: Record<string, unknown>) => ctx.http().post("/admin/menu/dishes").set(bearer(admin)).send(dishBody({ slug: "prueba-invalida", ...over }));
    expect((await bad({ modifierGroups: [{ name: "Adiciones", minSelect: 2, maxSelect: 1, options: [{ name: "A", priceDelta: 0, isDefault: false }] }] }).expect(400)).body.message).toMatch(/mínimo/);
    expect((await bad({ modifierGroups: [{ name: "Adiciones", minSelect: 0, maxSelect: 3, options: [{ name: "A", priceDelta: 0, isDefault: false }] }] }).expect(400)).body.message).toMatch(/máximo/);
    expect((await bad({ tags: ["VEGANO"], allergens: ["LACTEOS"] }).expect(400)).body.message).toMatch(/vegano/);
    await bad({ categoryId: "6f1c1c1c-1c1c-4c1c-8c1c-1c1c1c1c1c1c" }).expect(404);
    await bad({ price: 12.5 }).expect(400);
    await bad({ tags: ["DELICIOSO"] }).expect(400);
  });

  it("marca un plato agotado hoy y lo oculta o muestra en la carta", async () => {
    const dish = await ctx.prisma.dish.findUniqueOrThrow({ where: { slug: "capuchino" } });
    const res = await ctx.http().patch(`/admin/menu/dishes/${dish.id}/status`).set(bearer(admin)).send({ soldOut: true }).expect(200);
    expect(res.body.soldOut).toBe(true);
    expect(new Date(res.body.soldOutUntil).getTime()).toBeGreaterThan(Date.now());
    const soldOut = await ctx.http().get("/admin/menu/dishes?status=soldOut").set(bearer(admin)).expect(200);
    expect(soldOut.body.map((d: { slug: string }) => d.slug)).toEqual(expect.arrayContaining(["capuchino", "pulpo-a-la-brasa"]));
    const summary = await ctx.http().get("/admin/summary").set(bearer(admin)).expect(200);
    expect(JSON.stringify(summary.body)).toContain("Capuchino");

    await ctx.http().patch(`/admin/menu/dishes/${dish.id}/status`).set(bearer(admin)).send({ soldOut: false, active: false }).expect(200);
    const menu = await ctx.http().get("/menu").expect(200);
    expect(JSON.stringify(menu.body)).not.toContain('"capuchino"');
    await ctx.http().get("/menu/dishes/capuchino").expect(404);
    await ctx.http().patch(`/admin/menu/dishes/${dish.id}/status`).set(bearer(admin)).send({ active: true }).expect(200);

    const search = await ctx.http().get("/admin/menu/dishes?q=capuchin").set(bearer(admin)).expect(200);
    expect(search.body.map((d: { slug: string }) => d.slug)).toEqual(["capuchino"]);
  });

  it("gestiona categorías: crear, ordenar y no borrar si tienen platos", async () => {
    const created = await ctx.http().post("/admin/menu/categories").set(bearer(admin)).send({ name: "Picadas para compartir", services: ["CENA"], active: true }).expect(201);
    expect(created.body.slug).toBe("picadas-para-compartir");
    const list = await ctx.http().get("/admin/menu/categories").set(bearer(admin)).expect(200);
    expect(list.body.at(-1).id).toBe(created.body.id);

    const ids = list.body.map((c: { id: string }) => c.id);
    const reordered = await ctx.http().put("/admin/menu/categories/order").set(bearer(admin)).send({ ids: [created.body.id, ...ids.filter((i: string) => i !== created.body.id)] }).expect(200);
    expect(reordered.body[0].id).toBe(created.body.id);

    // Vacía no aparece en la carta; con platos no se borra.
    expect((await ctx.http().get("/menu").expect(200)).body.categories[0].slug).toBe("cafe");
    await ctx.http().delete(`/admin/menu/categories/${categoryId}`).set(bearer(admin)).expect(409);
    await ctx.http().delete(`/admin/menu/categories/${created.body.id}`).set(bearer(admin)).expect(204);
  });

  it("edita el menú de degustación y sus tiempos", async () => {
    const [menu] = (await ctx.http().get("/admin/menu/tasting").set(bearer(admin)).expect(200)).body;
    const res = await ctx.http()
      .put(`/admin/menu/tasting/${menu.id}`)
      .set(bearer(admin))
      .send({
        name: menu.name, nameEn: menu.nameEn, slug: menu.slug, description: menu.description, descriptionEn: menu.descriptionEn, price: 280_000, pairingPrice: menu.pairingPrice, active: true,
        courses: menu.courses.slice(0, 5).map(({ id: _i, menuId: _m, position: _p, ...c }: Record<string, unknown>) => c),
      })
      .expect(200);
    expect(res.body.price).toBe(280_000);
    expect(res.body.courses.map((c: { position: number }) => c.position)).toEqual([1, 2, 3, 4, 5]);
    const pub = await ctx.http().get("/menu").expect(200);
    expect(pub.body.tastingMenus[0].courses).toHaveLength(5);
  });
});
