import { randomUUID } from "crypto";
import { bogotaDate } from "../src/restaurant/time";
import { bearer, boot, lastMail, signup, type Ctx } from "./helpers";

describe("Cuenta del cliente (e2e)", () => {
  let ctx: Ctx;
  let ana: { id: string; email: string; token: string };
  let luis: { id: string; email: string; token: string };

  const as = (u: { token: string }) => ({
    get: (path: string) => ctx.http().get(path).set(bearer(u.token)),
    post: (path: string, body: object = {}) => ctx.http().post(path).set(bearer(u.token)).send(body),
    put: (path: string, body: object = {}) => ctx.http().put(path).set(bearer(u.token)).send(body),
    patch: (path: string, body: object = {}) => ctx.http().patch(path).set(bearer(u.token)).send(body),
    del: (path: string) => ctx.http().delete(path).set(bearer(u.token)),
  });

  beforeAll(async () => {
    ctx = await boot();
    [ana, luis] = [await signup(ctx), await signup(ctx)];
    // Abierto siempre y platos de todo el día: la prueba no depende de la hora en que corre.
    const locations = await ctx.prisma.location.findMany();
    await ctx.prisma.specialDay.deleteMany();
    await ctx.prisma.openingHours.deleteMany();
    await ctx.prisma.openingHours.createMany({ data: locations.flatMap((l) => [0, 1, 2, 3, 4, 5, 6].flatMap((dayOfWeek) => [{ locationId: l.id, dayOfWeek, open: "00:00", close: "12:00" }, { locationId: l.id, dayOfWeek, open: "11:00", close: "02:00" }])) });
    await ctx.prisma.menuCategory.updateMany({ data: { services: [] } });
    await ctx.prisma.dish.updateMany({ data: { services: [] } });
  });
  afterAll(async () => ctx.app.close());

  it("exige sesión en todas las rutas", async () => {
    for (const path of ["/me/addresses", "/me/favorites", "/me/favorites/slugs", "/me/reservations", "/me/orders", "/me/orders/CL-1/reorder"]) expect((await ctx.http().get(path)).status).toBe(401);
    expect((await ctx.http().patch("/me").send({})).status).toBe(401);
  });

  it("edita los datos y el boletín sigue la casilla solo cuando cambia", async () => {
    const data = { firstName: "Ana María", lastName: "Pérez", phone: "300 123-4567", locale: "en", marketingOptIn: true };
    const res = await as(ana).patch("/me", data);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ firstName: "Ana María", phone: "3001234567", locale: "en", marketingOptIn: true, email: ana.email });
    expect(res.body.passwordHash).toBeUndefined();
    const subscribed = () => ctx.prisma.newsletterSubscriber.count({ where: { email: ana.email } });
    expect(await subscribed()).toBe(1);
    expect((await as(ana).patch("/me", { ...data, phone: "", marketingOptIn: false })).body.phone).toBeNull();
    expect(await subscribed()).toBe(0);
    await ctx.prisma.newsletterSubscriber.create({ data: { email: ana.email } });
    await as(ana).patch("/me", { ...data, marketingOptIn: false });
    expect(await subscribed()).toBe(1);
    expect((await as(ana).patch("/me", { ...data, phone: "123" })).status).toBe(400);
    expect((await as(ana).patch("/me", { ...data, role: "ADMIN" })).status).toBe(400);
  });

  const address = (over: object = {}) => ({ label: "Casa", fullName: "Ana Pérez", phone: "300 123 4567", line1: "Calle 70 # 5-30", line2: "Apto 501", neighborhood: "Rosales", city: "Bogotá", department: "Bogotá D.C.", ...over });

  it("direcciones: siempre hay una sola predeterminada", async () => {
    const list = async () => (await as(ana).get("/me/addresses")).body as { id: string; label: string; isDefault: boolean }[];
    const home = await as(ana).post("/me/addresses", address());
    expect(home.status).toBe(201);
    expect(home.body).toMatchObject({ isDefault: true, phone: "3001234567" });
    expect(home.body.userId).toBeUndefined();
    const office = await as(ana).post("/me/addresses", address({ label: "Oficina", line1: "Carrera 7 # 71-21" }));
    expect(office.body.isDefault).toBe(false);
    expect((await as(ana).put(`/me/addresses/${office.body.id}`, address({ label: "Oficina", isDefault: true }))).body.isDefault).toBe(true);
    expect((await list()).map((a) => [a.label, a.isDefault])).toEqual([["Oficina", true], ["Casa", false]]);
    // Desmarcar la única predeterminada no la quita.
    expect((await as(ana).put(`/me/addresses/${office.body.id}`, address({ label: "Oficina", isDefault: false }))).body.isDefault).toBe(true);
    expect((await as(ana).del(`/me/addresses/${office.body.id}`)).status).toBe(204);
    expect((await list()).map((a) => [a.label, a.isDefault])).toEqual([["Casa", true]]);
    expect((await as(ana).post("/me/addresses", address({ line1: "" }))).status).toBe(400);
  });

  it("direcciones: son privadas y tienen tope aunque lleguen a la vez", async () => {
    const [home] = (await as(ana).get("/me/addresses")).body;
    expect((await as(luis).get("/me/addresses")).body).toEqual([]);
    expect((await as(luis).put(`/me/addresses/${home.id}`, address())).status).toBe(404);
    expect((await as(luis).del(`/me/addresses/${home.id}`)).status).toBe(404);
    const results = await Promise.all(Array.from({ length: 13 }, (_, i) => as(luis).post("/me/addresses", address({ label: `D${i}`, isDefault: true }))));
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await ctx.prisma.address.count({ where: { userId: luis.id, isDefault: true } })).toBe(1);
  });

  it("favoritos: agregar y quitar se puede repetir, y lo que sale de la carta no aparece", async () => {
    for (const slug of ["pandebono", "hamburguesa-lena", "pandebono"]) expect((await as(ana).put(`/me/favorites/${slug}`)).status).toBe(204);
    expect((await as(ana).put("/me/favorites/no-existe")).status).toBe(404);
    expect((await as(ana).get("/me/favorites/slugs")).body.sort()).toEqual(["hamburguesa-lena", "pandebono"]);
    const list = await as(ana).get("/me/favorites?lang=en");
    expect(list.body.map((d: { slug: string }) => d.slug)).toEqual(["hamburguesa-lena", "pandebono"]);
    expect(list.body[0]).toMatchObject({ soldOut: false, price: expect.any(Number) });
    expect((await as(luis).get("/me/favorites")).body).toEqual([]);
    await ctx.prisma.dish.update({ where: { slug: "pandebono" }, data: { active: false } });
    expect((await as(ana).get("/me/favorites")).body).toHaveLength(1);
    await ctx.prisma.dish.update({ where: { slug: "pandebono" }, data: { active: true } });
    for (let i = 0; i < 2; i++) expect((await as(ana).del("/me/favorites/pandebono")).status).toBe(204);
    expect((await as(ana).get("/me/favorites/slugs")).body).toEqual(["hamburguesa-lena"]);
  });

  it("mis reservas: cambiar y cancelar sin el enlace del correo, solo las propias", async () => {
    const date = bogotaDate(new Date(), 3);
    const booked = await as(ana).post("/reservations", { location: "chapinero", date, time: "19:00", partySize: 2, name: "Ana Pérez", email: ana.email, phone: "3001234567", acceptPolicy: true });
    expect(booked.status).toBe(201);
    const { code, token } = booked.body;
    const move = { date, time: "20:00", partySize: 3 };
    expect((await as(luis).patch(`/me/reservations/${code}`, move)).status).toBe(404);
    expect((await as(luis).post(`/me/reservations/${code}/cancel`)).status).toBe(404);
    expect((await as(ana).patch(`/me/reservations/${code}`, { ...move, time: "20:10" })).status).toBe(400);
    const changed = await as(ana).patch(`/me/reservations/${code}`, move);
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({ code, time: "20:00", partySize: 3, canModify: true });
    // El correo trae un enlace nuevo que funciona; el anterior deja de servir.
    const mail = await lastMail(ctx, (x) => x.template === "reservationChanged" && x.to === ana.email);
    const fresh = decodeURIComponent(/[?&]t=([^&\s]+)/.exec(mail.text)![1]);
    expect((await ctx.http().post("/reservations/manage").send({ code, token: fresh })).status).toBe(200);
    expect((await ctx.http().post("/reservations/manage").send({ code, token })).status).toBe(404);
    expect((await as(ana).post(`/me/reservations/${code}/cancel?lang=en`)).body).toMatchObject({ status: "CANCELLED", canModify: false });
    expect((await as(ana).post(`/me/reservations/${code}/cancel`)).status).toBe(400);
  });

  it("volver a pedir: arma el carrito con la carta de hoy y avisa lo que cambió", async () => {
    const zone = (await ctx.http().get("/orders/options")).body.locations[0].zones[0];
    const burger = (await ctx.http().get("/menu/dishes/hamburguesa-lena")).body;
    const id = (name: string) => burger.modifierGroups.flatMap((g: { options: { id: string; name: string }[] }) => g.options).find((o: { name: string }) => o.name === name).id;
    const items = [{ dish: "hamburguesa-lena", quantity: 2, options: [id("Medio"), id("Papas rústicas"), id("Tocineta")], notes: "Salsa aparte" }, { dish: "pandebono", quantity: 3, options: [] }];
    const cart = { location: "chapinero", type: "DELIVERY", zoneId: zone.id, items };
    const q = await ctx.http().post("/orders/quote").send(cart);
    expect(q.body.problems).toEqual([]);
    const placed = await as(ana).post("/orders", { ...cart, name: "Ana Pérez", email: ana.email, phone: "3001234567", line1: "Calle 70 # 5-30", neighborhood: "Rosales", method: "COD", expectedTotal: q.body.total, idempotencyKey: randomUUID(), acceptTerms: true });
    expect(placed.status).toBe(201);
    const { number } = placed.body;
    expect((await as(ana).get("/me/orders")).body[0]).toMatchObject({ number, token: placed.body.token });

    const again = await as(ana).get(`/me/orders/${number}/reorder`);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ type: "DELIVERY", location: "chapinero", zoneId: zone.id, neighborhood: "Rosales", unavailable: [], changed: [] });
    // Lo que devuelve se puede cotizar tal cual y cuesta lo mismo.
    const lines = again.body.lines.map((l: { dish: string; options: string[]; quantity: number; notes: string }) => ({ dish: l.dish, options: l.options, quantity: l.quantity, notes: l.notes }));
    const requote = await ctx.http().post("/orders/quote").send({ ...cart, items: lines });
    expect(requote.body.problems).toEqual([]);
    expect(requote.body.total).toBe(q.body.total);
    expect(again.body.lines.reduce((n: number, l: { unitPrice: number; quantity: number }) => n + l.unitPrice * l.quantity, 0)).toBe(q.body.subtotal);

    await ctx.prisma.modifierOption.deleteMany({ where: { name: "Tocineta", group: { dish: { slug: "hamburguesa-lena" } } } });
    await ctx.prisma.dish.update({ where: { slug: "pandebono" }, data: { soldOutUntil: new Date(Date.now() + 3_600_000) } });
    await ctx.prisma.deliveryZone.update({ where: { id: zone.id }, data: { active: false } });
    const later = await as(ana).get(`/me/orders/${number}/reorder?lang=en`);
    expect(later.body).toMatchObject({ zoneId: null, neighborhood: null });
    expect(later.body.lines).toHaveLength(1);
    expect(later.body.lines[0].optionNames).toEqual(["Medium rare", "Rustic fries"]);
    expect(later.body.changed).toHaveLength(1);
    expect(later.body.unavailable).toHaveLength(1);

    expect((await as(luis).get(`/me/orders/${number}/reorder`)).status).toBe(404);
  });
});
