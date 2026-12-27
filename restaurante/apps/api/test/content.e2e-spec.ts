import { boot, bearer, lastMail, signup, type Ctx } from "./helpers";
import { csvCell } from "../src/content/content.service";

const ORIGIN = { Origin: "http://localhost:3001" };

describe("Contenido de marca: inicio, reseñas, galería, contacto y boletín (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  let customer: string;
  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
    customer = (await signup(ctx)).token;
  });
  afterAll(async () => ctx.app.close());

  it("entrega el inicio completo y traducido", async () => {
    const es = (await ctx.http().get("/content/home")).body;
    expect(es.dishOfMonth.slug).toBe("punta-de-anca");
    expect(es.dishOfMonth.name).toBe("Punta de anca a la leña");
    expect(es.popular).toHaveLength(6);
    expect(es.popular[0].price).toBeGreaterThan(0);
    expect(es.menuPreview.length).toBeGreaterThan(0);
    expect(es.tasting.courses).toHaveLength(7);
    expect(es.reviews.count).toBe(22);
    expect(es.reviews.average).toBeGreaterThan(4);
    expect(es.reviews.items).toHaveLength(6);
    expect(es.reviews.items.slice(0, 4).every((r: { rating: number }) => r.rating === 5)).toBe(true);
    expect(es.events).toHaveLength(3);
    expect(es.gallery).toHaveLength(8);
    expect(es.team).toHaveLength(3);

    const en = (await ctx.http().get("/content/home?lang=en")).body;
    expect(en.dishOfMonth.name).toBe("Wood-fired picanha");
    expect(en.team[0].role).toBe("Executive chef");
    expect((await ctx.http().get("/content/home?lang=fr")).status).toBe(400);
  });

  it("lista reseñas aprobadas con promedio, reparto y paginación", async () => {
    const r = (await ctx.http().get("/content/reviews")).body;
    expect(r.count).toBe(22);
    expect(r.total).toBe(22);
    expect(r.pages).toBe(2);
    expect(r.items).toHaveLength(12);
    expect(Object.values(r.distribution).reduce((a: number, b) => a + (b as number), 0)).toBe(22);
    const fives = (await ctx.http().get("/content/reviews?rating=5")).body;
    expect(fives.total).toBe(r.distribution[5]);
    expect(fives.items.every((x: { rating: number }) => x.rating === 5)).toBe(true);
    expect((await ctx.http().get("/content/reviews?page=2")).body.items).toHaveLength(10);
  });

  it("una reseña nueva entra por moderar y se publica desde el panel", async () => {
    const bad = await ctx.http().post("/content/reviews").set(ORIGIN).send({ authorName: "A", rating: 7, body: "corta", acceptPrivacy: false });
    expect(bad.status).toBe(400);
    expect((await ctx.http().post("/content/reviews").set({ Origin: "https://otro.example" }).send({})).status).toBe(403);

    const res = await ctx.http().post("/content/reviews").set(ORIGIN).set(bearer(customer)).send({ authorName: "Ana P.", rating: 5, title: "Delicioso", body: "La punta de anca estaba perfecta.", locale: "es", acceptPrivacy: true });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("PENDING");
    // No se publica sola.
    expect((await ctx.http().get("/content/reviews")).body.count).toBe(22);

    expect((await ctx.http().get("/admin/reviews").set(bearer(customer))).status).toBe(403);
    const pending = (await ctx.http().get("/admin/reviews?status=PENDING").set(bearer(admin))).body;
    expect(pending.counts.PENDING).toBe(4);
    const mine = pending.items.find((x: { authorName: string }) => x.authorName === "Ana P.");
    expect(mine.userId).toBeTruthy();

    const upd = await ctx.http().patch(`/admin/reviews/${mine.id}`).set(bearer(admin)).send({ status: "APPROVED", featured: true, reply: "¡Gracias, Ana!" });
    expect(upd.status).toBe(200);
    const pub = (await ctx.http().get("/content/reviews")).body;
    expect(pub.count).toBe(23);
    expect(pub.items[0].reply).toBe("¡Gracias, Ana!");

    // Rechazarla le quita el destacado.
    const rej = await ctx.http().patch(`/admin/reviews/${mine.id}`).set(bearer(admin)).send({ status: "REJECTED" });
    expect(rej.body.featured).toBe(false);
    expect((await ctx.http().delete(`/admin/reviews/${mine.id}`).set(bearer(admin))).status).toBe(204);
    expect((await ctx.http().delete(`/admin/reviews/${mine.id}`).set(bearer(admin))).status).toBe(404);
  });

  it("el campo trampa descarta a los bots sin avisarles", async () => {
    const res = await ctx.http().post("/content/reviews").set(ORIGIN).send({ authorName: "Bot", rating: 5, body: "Compre seguidores baratos aqui", acceptPrivacy: true, website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect(await ctx.prisma.review.count({ where: { authorName: "Bot" } })).toBe(0);
  });

  it("guarda el mensaje de contacto, avisa al restaurante y se gestiona en el panel", async () => {
    const bad = await ctx.http().post("/content/contact").set(ORIGIN).send({ name: "Luis", email: "no-es-correo", subject: "otro", message: "hola", acceptPrivacy: true });
    expect(bad.status).toBe(400);
    const res = await ctx.http().post("/content/contact").set(ORIGIN).send({ name: "Luis Gómez", email: "Luis@Example.com", phone: "3001234567", subject: "eventos", message: "Quiero cotizar una cena para 30 personas.\nGracias", acceptPrivacy: true });
    expect(res.status).toBe(201);
    const mail = await lastMail(ctx, (m) => m.template === "contactNotice");
    expect(mail.subject).toContain("Eventos y celebraciones");
    expect(mail.text).toContain("luis@example.com");

    const list = (await ctx.http().get("/admin/messages").set(bearer(admin))).body;
    expect(list.pending).toBe(1);
    const id = list.items[0].id;
    await ctx.http().patch(`/admin/messages/${id}`).set(bearer(admin)).send({ handled: true }).expect(200);
    expect((await ctx.http().get("/admin/messages").set(bearer(admin))).body.items).toHaveLength(0);
    expect((await ctx.http().get("/admin/messages?filter=handled").set(bearer(admin))).body.items).toHaveLength(1);
    await ctx.http().delete(`/admin/messages/${id}`).set(bearer(admin)).expect(204);
  });

  it("suscribe al boletín una sola vez y exporta CSV", async () => {
    const send = () => ctx.http().post("/content/newsletter").set(ORIGIN).send({ email: " Ana@Example.com ", locale: "en", acceptPrivacy: true });
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect(await ctx.prisma.newsletterSubscriber.count()).toBe(1);
    const welcome = await lastMail(ctx, (m) => m.template === "newsletterWelcome");
    expect(welcome.to).toBe("ana@example.com");
    expect(welcome.subject).toMatch(/list/);
    expect((await ctx.http().post("/content/newsletter").set(ORIGIN).send({ email: "x@example.com" })).status).toBe(400);

    const csv = await ctx.http().get("/admin/newsletter.csv").set(bearer(admin));
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text.split("\n")[1]).toMatch(/^ana@example\.com,en,/);
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
  });

  it("administra la galería y el equipo con orden", async () => {
    const created = await ctx.http().post("/admin/gallery").set(bearer(admin)).send({ url: "http://localhost:4001/media/galeria/2026/12/foto.jpg", alt: "Terraza al atardecer", category: "LUGAR" });
    expect(created.status).toBe(201);
    expect((await ctx.http().post("/admin/gallery").set(bearer(admin)).send({ url: "nada", alt: "x", category: "OTRA" })).status).toBe(400);
    const all = (await ctx.http().get("/admin/gallery").set(bearer(admin))).body as { id: string }[];
    expect(all).toHaveLength(13);
    expect(all[12].id).toBe(created.body.id);
    const reordered = (await ctx.http().put("/admin/gallery/order").set(bearer(admin)).send({ ids: [created.body.id, ...all.slice(0, 12).map((g) => g.id)] })).body;
    expect(reordered[0].id).toBe(created.body.id);
    expect((await ctx.http().get("/content/gallery?lang=en")).body[0].alt).toBe("Terraza al atardecer");

    await ctx.http().patch(`/admin/gallery/${created.body.id}`).set(bearer(admin)).send({ url: created.body.url, alt: "Terraza", altEn: "Terrace", category: "LUGAR", active: false }).expect(200);
    expect((await ctx.http().get("/content/gallery")).body).toHaveLength(12);
    await ctx.http().delete(`/admin/gallery/${created.body.id}`).set(bearer(admin)).expect(204);

    const member = await ctx.http().post("/admin/team").set(bearer(admin)).send({ name: "Pedro Ruiz", role: "Sommelier", roleEn: "Sommelier", bio: "Diez años recorriendo viñedos de Chile y Argentina.", photo: "" });
    expect(member.status).toBe(201);
    expect(member.body.photo).toBeNull();
    expect((await ctx.http().get("/content/team")).body).toHaveLength(4);
    await ctx.http().delete(`/admin/team/${member.body.id}`).set(bearer(admin)).expect(204);
    expect((await ctx.http().get("/admin/team").set(bearer(customer))).status).toBe(403);
  });
});
