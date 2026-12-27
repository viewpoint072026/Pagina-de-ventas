import { boot, bearer, signup, type Ctx } from "./helpers";
import { bogotaDate } from "../src/restaurant/time";

const SETTINGS = {
  name: "Casa Leña",
  tagline: "Cocina de fuego, café y barra",
  taglineEn: "Wood-fire kitchen, coffee and bar",
  description: "Restaurante de demostración.",
  descriptionEn: "",
  cuisine: " Colombiana, Parrilla ",
  cuisineEn: "Colombian, Grill",
  type: "GOURMET",
  logoUrl: "",
  email: "Hola@CasaLena.example.co",
  phone: "+57 601 555 0123",
  whatsapp: "57 300 123 4567",
  instagram: "https://www.instagram.com/casalena",
  facebook: "",
  tiktok: "",
  googleReviewsUrl: "",
  legalName: "CASA LEÑA S.A.S.",
  nit: "900.123.456-7",
  reservationsEnabled: true,
  deliveryEnabled: true,
  pickupEnabled: false,
  eventsEnabled: true,
  giftCardsEnabled: true,
  suggestedTipPercent: 10,
};

const LOCATION = {
  name: "Casa Leña Usaquén",
  slug: "usaquen",
  address: "Carrera 6 #119-00",
  neighborhood: "Usaquén",
  city: "Bogotá",
  department: "Bogotá D.C.",
  latitude: 4.695,
  longitude: -74.03,
  phone: "",
  whatsapp: "",
  email: "",
  isMain: false,
  active: true,
};

describe("Panel: configuración, sedes y horarios (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  let customer: string;
  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
    customer = (await signup(ctx)).token;
  });
  afterAll(async () => ctx.app.close());

  it("solo los administradores entran al panel", async () => {
    expect((await ctx.http().get("/admin/summary")).status).toBe(401);
    expect((await ctx.http().get("/admin/summary").set(bearer(customer))).status).toBe(403);
    expect((await ctx.http().get("/admin/summary").set(bearer(admin))).status).toBe(200);
  });

  it("resume el día con reservas, pedidos, ventas y pendientes del demo", async () => {
    const s = (await ctx.http().get("/admin/summary").set(bearer(admin))).body;
    expect(s.date).toBe(bogotaDate());
    expect(s.reservations.count).toBe(10);
    expect(s.reservations.covers).toBeGreaterThanOrEqual(20);
    expect(s.reservations.waitlist).toBe(2);
    expect(s.orders.count).toBe(9);
    // El pedido cancelado no cuenta como venta.
    expect(s.orders.paidCount).toBe(8);
    expect(s.orders.sales).toBeGreaterThan(0);
    expect(s.salesSeries).toHaveLength(7);
    expect(s.salesSeries[6].date).toBe(bogotaDate());
    expect(s.pending.reviews).toBe(3);
    expect(s.events.length).toBe(3);
    expect(s.soldOut.map((d: { name: string }) => d.name)).toEqual(["Pulpo a la brasa"]);
    expect(s.catalog).toEqual({ dishes: 60, categories: 10, locations: 2 });
  });

  it("guarda la configuración, normaliza datos y rechaza valores inválidos", async () => {
    const res = await ctx.http().put("/admin/settings").set(bearer(admin)).send(SETTINGS);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ type: "GOURMET", email: "hola@casalena.example.co", whatsapp: "573001234567", facebook: null, descriptionEn: null, isDemo: false });

    const bad = await ctx.http().put("/admin/settings").set(bearer(admin)).send({ ...SETTINGS, whatsapp: "3001234567", type: "BUFFET" });
    expect(bad.status).toBe(400);
    expect(bad.body.message.join(" ")).toMatch(/WhatsApp/);
    expect((await ctx.http().put("/admin/settings").set(bearer(admin)).send({ ...SETTINGS, extra: 1 })).status).toBe(400);
    expect((await ctx.http().put("/admin/settings").set(bearer(customer)).send(SETTINGS)).status).toBe(403);
  });

  it("el sitio público recibe la configuración, el tema y las sedes en el idioma pedido", async () => {
    const es = (await ctx.http().get("/site")).body;
    expect(es).toMatchObject({ name: "Casa Leña", theme: "gourmet", tagline: "Cocina de fuego, café y barra", modules: { pickup: false } });
    expect(es.cuisine).toBe("Colombiana, Parrilla");
    expect(es.social).toEqual([{ key: "instagram", label: "Instagram", href: "https://www.instagram.com/casalena" }]);
    expect(es.locations[0]).toMatchObject({ slug: "chapinero", isMain: true });
    expect(es.locations[0].hours).toHaveLength(7);
    expect(es.locations[0].hours[1]).toEqual([{ open: "07:00", close: "22:00" }]);
    // Medellín cierra entre almuerzo y cena.
    expect(es.locations[1].hours[1]).toEqual([{ open: "07:30", close: "15:30" }, { open: "18:00", close: "22:30" }]);
    expect(es.locations[0].specialDays.length).toBeGreaterThan(0);
    expect(es.passwordHash).toBeUndefined();

    const en = (await ctx.http().get("/site?lang=en")).body;
    expect(en.tagline).toBe("Wood-fire kitchen, coffee and bar");
    expect(en.cuisine).toBe("Colombian, Grill");
    // Sin traducción, se usa el texto en español.
    expect(en.description).toBe("Restaurante de demostración.");
    expect(en.locations[0].parking).toMatch(/Partner parking/);
    expect((await ctx.http().get("/site?lang=fr")).status).toBe(400);
  });

  it("crea, edita y borra sedes; solo hay una principal", async () => {
    const created = await ctx.http().post("/admin/locations").set(bearer(admin)).send(LOCATION);
    expect(created.status).toBe(201);
    const id = created.body.id;
    expect(created.body).toMatchObject({ slug: "usaquen", isMain: false, phone: null, hours: [[], [], [], [], [], [], []] });

    expect((await ctx.http().post("/admin/locations").set(bearer(admin)).send(LOCATION)).status).toBe(409);
    expect((await ctx.http().post("/admin/locations").set(bearer(admin)).send({ ...LOCATION, slug: "Con Espacios" })).status).toBe(400);

    // Volverla principal le quita la marca a la anterior.
    const main = await ctx.http().patch(`/admin/locations/${id}`).set(bearer(admin)).send({ ...LOCATION, isMain: true });
    expect(main.status).toBe(200);
    const list = (await ctx.http().get("/admin/locations").set(bearer(admin))).body as { slug: string; isMain: boolean }[];
    expect(list.filter((l) => l.isMain).map((l) => l.slug)).toEqual(["usaquen"]);
    // La principal no se puede desmarcar, desactivar ni borrar.
    expect((await ctx.http().patch(`/admin/locations/${id}`).set(bearer(admin)).send({ ...LOCATION, isMain: false })).status).toBe(400);
    expect((await ctx.http().patch(`/admin/locations/${id}`).set(bearer(admin)).send({ ...LOCATION, isMain: true, active: false })).status).toBe(400);
    expect((await ctx.http().delete(`/admin/locations/${id}`).set(bearer(admin))).status).toBe(400);

    // Chapinero vuelve a ser la principal; la de prueba ya se puede borrar.
    const chapinero = list.find((l) => l.slug === "chapinero") as unknown as { id: string };
    const back = (await ctx.http().get(`/admin/locations/${chapinero.id}`).set(bearer(admin))).body;
    const { id: _id, createdAt, updatedAt, isDemo, hours, specialDays, areas, deliveryZones, ...editable } = back;
    expect((await ctx.http().patch(`/admin/locations/${chapinero.id}`).set(bearer(admin)).send({ ...editable, isMain: true })).status).toBe(200);
    expect((await ctx.http().delete(`/admin/locations/${id}`).set(bearer(admin))).status).toBe(204);

    // Una sede con reservas no se borra: se desactiva.
    expect((await ctx.http().delete(`/admin/locations/${chapinero.id}`).set(bearer(admin))).status).toBe(400);
    const medellin = await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "medellin" } });
    await ctx.prisma.reservation.updateMany({ where: { code: { endsWith: "01" } }, data: { locationId: medellin.id } });
    expect((await ctx.http().delete(`/admin/locations/${medellin.id}`).set(bearer(admin))).status).toBe(409);
  });

  it("reemplaza el horario semanal con turnos partidos y valida cruces", async () => {
    const loc = await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "chapinero" } });
    const ok = await ctx.http().put(`/admin/locations/${loc.id}/hours`).set(bearer(admin)).send({
      shifts: [
        { dayOfWeek: 2, open: "07:00", close: "15:00" },
        { dayOfWeek: 2, open: "18:00", close: "01:00" },
        { dayOfWeek: 6, open: "08:00", close: "23:00" },
      ],
    });
    expect(ok.status).toBe(200);
    expect(ok.body.hours[2]).toEqual([{ open: "07:00", close: "15:00" }, { open: "18:00", close: "01:00" }]);
    expect(ok.body.hours[1]).toEqual([]);

    const cross = await ctx.http().put(`/admin/locations/${loc.id}/hours`).set(bearer(admin)).send({
      shifts: [{ dayOfWeek: 3, open: "07:00", close: "15:00" }, { dayOfWeek: 3, open: "14:00", close: "20:00" }],
    });
    expect(cross.status).toBe(400);
    expect(cross.body.message).toMatch(/^Miércoles: .*se cruzan/);
    expect((await ctx.http().put(`/admin/locations/${loc.id}/hours`).set(bearer(admin)).send({ shifts: [{ dayOfWeek: 7, open: "07:00", close: "15:00" }] })).status).toBe(400);
    expect((await ctx.http().put(`/admin/locations/${loc.id}/hours`).set(bearer(admin)).send({ shifts: [{ dayOfWeek: 1, open: "7am", close: "15:00" }] })).status).toBe(400);
  });

  it("agrega festivos y cierres, y los reemplaza por fecha", async () => {
    const loc = await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "chapinero" } });
    const date = bogotaDate(new Date(), 10);
    const closed = await ctx.http().post(`/admin/locations/${loc.id}/special-days`).set(bearer(admin)).send({ date, closed: true, note: "Inventario" });
    expect(closed.status).toBe(201);
    expect(closed.body).toMatchObject({ date, closed: true, open: null });

    const hours = await ctx.http().post(`/admin/locations/${loc.id}/special-days`).set(bearer(admin)).send({ date, closed: false, open: "10:00", close: "14:00" });
    expect(hours.body).toMatchObject({ id: closed.body.id, closed: false, open: "10:00", close: "14:00", note: null });

    expect((await ctx.http().post(`/admin/locations/${loc.id}/special-days`).set(bearer(admin)).send({ date, closed: false })).status).toBe(400);
    expect((await ctx.http().post(`/admin/locations/${loc.id}/special-days`).set(bearer(admin)).send({ date: "2020-01-01", closed: true })).status).toBe(400);

    const site = (await ctx.http().get("/site")).body;
    expect(site.locations[0].specialDays).toContainEqual({ date, closed: false, open: "10:00", close: "14:00", note: null });

    expect((await ctx.http().delete(`/admin/special-days/${closed.body.id}`).set(bearer(admin))).status).toBe(204);
    expect((await ctx.http().delete(`/admin/special-days/${closed.body.id}`).set(bearer(admin))).status).toBe(404);
  });

  it("sube el logo validando el tipo real del archivo", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a40000000049454e44ae426082", "hex");
    const up = await ctx.http().post("/admin/uploads?kind=logo").set(bearer(admin)).attach("file", png, { filename: "logo.png", contentType: "image/png" });
    expect(up.status).toBe(201);
    expect(up.body.url).toMatch(/\/media\/logo\/\d{4}\/\d{2}\/[0-9a-f]{24}\.png$/);
    const served = await ctx.http().get(new URL(up.body.url).pathname);
    expect(served.status).toBe(200);

    const fake = await ctx.http().post("/admin/uploads").set(bearer(admin)).attach("file", Buffer.from("<svg/>"), { filename: "x.png", contentType: "image/png" });
    expect(fake.status).toBe(400);
    expect((await ctx.http().post("/admin/uploads?kind=otro").set(bearer(admin)).attach("file", png, { filename: "a.png", contentType: "image/png" })).status).toBe(400);
  });

  it("administra usuarios sin permitir quitarse el acceso a uno mismo", async () => {
    const list = (await ctx.http().get("/admin/users?role=ADMIN").set(bearer(admin))).body;
    expect(list.items).toHaveLength(1);
    const me = list.items[0];
    expect((await ctx.http().patch(`/admin/users/${me.id}`).set(bearer(admin)).send({ role: "CUSTOMER" })).status).toBe(400);

    const other = await signup(ctx, { email: "mesero@example.com" });
    const promoted = await ctx.http().patch(`/admin/users/${other.id}`).set(bearer(admin)).send({ role: "ADMIN" });
    expect(promoted.body.role).toBe("ADMIN");
    // Cambiar el rol cierra sus sesiones.
    expect((await ctx.http().get("/auth/me").set(bearer(other.token))).status).toBe(401);
    const found = (await ctx.http().get("/admin/users?q=mesero").set(bearer(admin))).body;
    expect(found.total).toBe(1);
  });
});
