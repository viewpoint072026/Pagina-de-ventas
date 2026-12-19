import { createHash } from "crypto";
import { boot, bearer, lastMail, signup, type Ctx } from "./helpers";

// Wompi con credenciales de prueba: la notificación se firma aquí igual que la firmaría Wompi.
process.env.WOMPI_PUBLIC_KEY = "pub_test_eventos";
process.env.WOMPI_INTEGRITY_SECRET = "test_integrity_eventos";
process.env.WOMPI_EVENTS_SECRET = "test_events_eventos";

function wompiEvent(reference: string, amount: number, status = "APPROVED", id = "tx-" + Math.random().toString(36).slice(2)) {
  const data = { transaction: { id, reference, status, amount_in_cents: amount * 100 } };
  const timestamp = Math.floor(Date.now() / 1000);
  const properties = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
  const values = `${id}${status}${amount * 100}`;
  const checksum = createHash("sha256").update(`${values}${timestamp}${process.env.WOMPI_EVENTS_SECRET}`).digest("hex");
  return { event: "transaction.updated", data, signature: { properties, checksum }, timestamp };
}

const PERSON = { name: "Laura Gómez", email: "laura@example.com", phone: "300 123 4567", acceptTerms: true };

describe("Eventos e inscripciones (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
  });
  afterAll(async () => ctx.app.close());

  it("lista los eventos demo próximos con cupos y en inglés", async () => {
    const es = await ctx.http().get("/events");
    expect(es.status).toBe(200);
    expect(es.body.length).toBe(4);
    const jazz = es.body.find((e: { slug: string }) => e.slug === "noche-de-jazz");
    expect(jazz).toMatchObject({ price: 0, capacity: 60, seatsLeft: 60, open: true });
    const en = await ctx.http().get("/events/noche-de-jazz?lang=en");
    expect(en.body.title).toBe("Fireside jazz night");
    expect(en.body.paymentMethods).toEqual([]);
  });

  it("inscripción gratis: queda confirmada, descuenta cupos y envía el correo", async () => {
    const res = await ctx.http().post("/events/noche-de-jazz/registrations").send({ ...PERSON, seats: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: "CONFIRMED", action: { type: "none" } });
    expect(res.body.code).toMatch(/^EV-[A-Z0-9]{6}$/);
    const mail = await lastMail(ctx, (m) => m.template === "eventRegistration" && m.to === PERSON.email);
    expect(mail.text).toContain(res.body.code);
    expect((await ctx.http().get("/events/noche-de-jazz")).body.seatsLeft).toBe(58);

    const view = await ctx.http().get(`/event-registrations/${res.body.code}?token=${res.body.token}`);
    expect(view.body).toMatchObject({ status: "CONFIRMED", seats: 2, canCancel: true });
    expect((await ctx.http().get(`/event-registrations/${res.body.code}?token=${"x".repeat(43)}`)).status).toBe(404);

    const cancel = await ctx.http().post(`/event-registrations/${res.body.code}/cancel?token=${res.body.token}`);
    expect(cancel.body.status).toBe("CANCELLED");
    expect((await ctx.http().get("/events/noche-de-jazz")).body.seatsLeft).toBe(60);
  });

  it("valida los datos y no deja pasarse del cupo", async () => {
    const bad = await ctx.http().post("/events/noche-de-jazz/registrations").send({ ...PERSON, phone: "123", seats: 0 });
    expect(bad.status).toBe(400);
    const ev = await ctx.prisma.event.update({ where: { slug: "noche-de-jazz" }, data: { capacity: 3 } });
    const first = await ctx.http().post("/events/noche-de-jazz/registrations").send({ ...PERSON, seats: 2 });
    expect(first.status).toBe(201);
    const over = await ctx.http().post("/events/noche-de-jazz/registrations").send({ ...PERSON, seats: 2 });
    expect(over.status).toBe(409);
    expect(over.body.message).toBe("Solo queda 1 cupo");
    // Dos inscripciones a la vez por el último cupo: solo una pasa.
    const [a, b] = await Promise.all([1, 2].map(() => ctx.http().post("/events/noche-de-jazz/registrations").send({ ...PERSON, seats: 1 })));
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    await ctx.prisma.event.update({ where: { id: ev.id }, data: { capacity: 60 } });
  });

  it("evento pagado con Wompi: aparta el cupo, confirma con la notificación firmada y rechaza montos distintos", async () => {
    const detail = await ctx.http().get("/events/clase-de-arepas");
    expect(detail.body.paymentMethods.map((m: { method: string }) => m.method)).toEqual(["WOMPI", "COD"]);
    expect((await ctx.http().post("/events/clase-de-arepas/registrations").send({ ...PERSON, seats: 2 })).status).toBe(400);

    const res = await ctx.http().post("/events/clase-de-arepas/registrations").send({ ...PERSON, seats: 2, method: "WOMPI", locale: "en" });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("PENDING_PAYMENT");
    expect(res.body.action.type).toBe("redirect");
    const url = new URL(res.body.action.url);
    expect(url.searchParams.get("amount-in-cents")).toBe(String(240_000 * 100));
    expect(url.searchParams.get("redirect-url")).toContain("/en/events/registration?codigo=");
    expect((await ctx.http().get("/events/clase-de-arepas")).body.seatsLeft).toBe(10);

    const reg = await ctx.prisma.eventRegistration.findUniqueOrThrow({ where: { code: res.body.code } });
    // Monto alterado: no se aplica.
    const wrong = await ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(reg.paymentReference!, 1_000));
    expect(wrong.body).toEqual({ received: true, applied: false });
    // Firma inválida: se ignora.
    const forged = wompiEvent(reg.paymentReference!, 240_000);
    forged.signature.checksum = "0".repeat(64);
    expect((await ctx.http().post("/payments/webhooks/wompi").send(forged)).body.applied).toBe(false);

    const ok = await ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(reg.paymentReference!, 240_000));
    expect(ok.body).toEqual({ received: true, applied: true });
    const mail = await lastMail(ctx, (m) => m.template === "eventRegistration" && m.subject.startsWith("You're in"));
    expect(mail.text).toContain("paid online");
    const view = await ctx.http().get(`/event-registrations/${res.body.code}?token=${res.body.token}&lang=en`);
    expect(view.body).toMatchObject({ status: "CONFIRMED", paid: true, canCancel: false });
    expect((await ctx.http().post(`/event-registrations/${res.body.code}/cancel?token=${res.body.token}`)).status).toBe(403);
  });

  it("el apartado vence: el cupo se libera", async () => {
    const res = await ctx.http().post("/events/cena-de-maridaje/registrations").send({ ...PERSON, seats: 3, method: "WOMPI" });
    expect((await ctx.http().get("/events/cena-de-maridaje")).body.seatsLeft).toBe(27);
    await ctx.prisma.eventRegistration.update({ where: { code: res.body.code }, data: { holdUntil: new Date(Date.now() - 1000) } });
    expect((await ctx.http().get("/events/cena-de-maridaje")).body.seatsLeft).toBe(30);
  });

  it("pagar en el restaurante respeta el tope y el panel marca el pago", async () => {
    const over = await ctx.http().post("/events/cena-de-maridaje/registrations").send({ ...PERSON, seats: 2, method: "COD" });
    expect(over.status).toBe(400);
    const res = await ctx.http().post("/events/cena-de-maridaje/registrations").send({ ...PERSON, seats: 1, method: "COD" });
    expect(res.body.status).toBe("CONFIRMED");
    const ev = await ctx.prisma.event.findUniqueOrThrow({ where: { slug: "cena-de-maridaje" } });
    const detail = await ctx.http().get(`/admin/events/${ev.id}`).set(bearer(admin));
    const reg = detail.body.registrations.find((r: { code: string }) => r.code === res.body.code);
    expect(reg).toMatchObject({ paymentMethod: "COD", paidAt: null });
    const paid = await ctx.http().patch(`/admin/event-registrations/${reg.id}`).set(bearer(admin)).send({ action: "PAID" });
    expect(paid.body.paidAt).toBeTruthy();
  });

  it("panel: crea, valida, edita y cancela eventos avisando a los inscritos", async () => {
    expect((await ctx.http().get("/admin/events")).status).toBe(401);
    const starts = new Date(Date.now() + 20 * 86_400_000);
    const body = {
      title: "Noche de boleros", slug: "noche-de-boleros", summary: "Boleros en vivo con trío y cena.", description: "Una noche de boleros con el trío de la casa.",
      startsAt: starts.toISOString(), endsAt: new Date(starts.getTime() - 3600_000).toISOString(), price: 0, capacity: 2, status: "PUBLISHED",
    };
    expect((await ctx.http().post("/admin/events").set(bearer(admin)).send(body)).status).toBe(400);
    const created = await ctx.http().post("/admin/events").set(bearer(admin)).send({ ...body, endsAt: new Date(starts.getTime() + 3 * 3600_000).toISOString() });
    expect(created.status).toBe(201);
    expect((await ctx.http().post("/admin/events").set(bearer(admin)).send({ ...body, endsAt: created.body.endsAt })).status).toBe(409);

    await ctx.http().post("/events/noche-de-boleros/registrations").send({ ...PERSON, email: "invitado@example.com", seats: 2 });
    const shrink = await ctx.http().put(`/admin/events/${created.body.id}`).set(bearer(admin)).send({ ...body, endsAt: created.body.endsAt, capacity: 1 });
    expect(shrink.status).toBe(400);
    expect((await ctx.http().delete(`/admin/events/${created.body.id}`).set(bearer(admin))).status).toBe(409);

    const list = await ctx.http().get("/admin/events").set(bearer(admin));
    expect(list.body.find((e: { slug: string }) => e.slug === "noche-de-boleros").stats).toMatchObject({ registrations: 1, seats: 2 });

    const cancelled = await ctx.http().put(`/admin/events/${created.body.id}`).set(bearer(admin)).send({ ...body, endsAt: created.body.endsAt, status: "CANCELLED" });
    expect(cancelled.status).toBe(200);
    await lastMail(ctx, (m) => m.template === "eventCancelled" && m.to === "invitado@example.com");
    expect((await ctx.http().post("/events/noche-de-boleros/registrations").send({ ...PERSON, seats: 1 })).status).toBe(400);
  });

  it("eventos privados: valida, avisa al cliente y al restaurante y se gestiona en el panel", async () => {
    const tooSoon = await ctx.http().post("/private-events").send({ ...PERSON, eventType: "Cumpleaños", date: new Date().toISOString().slice(0, 10), guests: 20 });
    expect(tooSoon.status).toBe(400);
    const date = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const res = await ctx.http().post("/private-events").send({ ...PERSON, company: "Acme", eventType: "Evento empresarial", date, guests: 40, budget: 6_000_000, message: "Cena de fin de año", locationSlug: "chapinero", locale: "en" });
    expect(res.status).toBe(201);
    const client = await lastMail(ctx, (m) => m.template === "privateEventReceived");
    expect(client.subject).toBe("We received your private event request");
    const internal = await lastMail(ctx, (m) => m.template === "privateEventNotify");
    expect(internal.text).toContain("Acme");
    expect(internal.text).toContain("Chapinero");

    const list = await ctx.http().get("/admin/private-events").set(bearer(admin));
    expect(list.body.items[0]).toMatchObject({ company: "Acme", guests: 40, date, status: "NEW" });
    expect(list.body.items[0].location.name).toContain("Chapinero");
    const upd = await ctx.http().patch(`/admin/private-events/${res.body.id}`).set(bearer(admin)).send({ status: "CONTACTED", notes: "Llamar el lunes" });
    expect(upd.body).toMatchObject({ status: "CONTACTED", notes: "Llamar el lunes" });
  });

  it("si se apagan los eventos en la configuración, el sitio responde 404", async () => {
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { eventsEnabled: false } });
    expect((await ctx.http().get("/events")).status).toBe(404);
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { eventsEnabled: true } });
  });
});
