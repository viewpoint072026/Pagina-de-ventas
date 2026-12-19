import { bearer, boot, lastMail, signup, type Ctx } from "./helpers";
import { bogotaDate } from "../src/restaurant/time";
import { ReservationsService } from "../src/reservations/reservations.service";

const GUEST = { name: "Camila Ríos", email: "camila@example.com", phone: "3001234567", acceptPolicy: true };

describe("Reservas y lista de espera (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  let date: string;
  const book = (body: Record<string, unknown>, token?: string) => {
    const req = ctx.http().post("/reservations");
    if (token) req.set(bearer(token));
    return req.send({ location: "chapinero", date, partySize: 2, ...GUEST, ...body });
  };

  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
    // Un día abierto, sin festivos de la demo, dentro de la ventana de reservas.
    const opts = await ctx.http().get("/reservations/options");
    const special = new Set<string>(opts.body.locations[0].specialDays.map((d: { date: string }) => d.date));
    for (let i = 3; ; i++) {
      date = bogotaDate(new Date(), i);
      if (!special.has(date)) break;
    }
  });
  afterAll(async () => ctx.app.close());

  it("entrega las sedes con sus zonas para el formulario", async () => {
    const res = await ctx.http().get("/reservations/options?lang=en");
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(true);
    const main = res.body.locations[0];
    expect(main.slug).toBe("chapinero");
    expect(main.areas.map((a: { name: string }) => a.name)).toEqual(["Dining room", "Terrace", "Bar"]);
    expect(main.hours).toHaveLength(7);
  });

  it("calcula la disponibilidad por franja y zona", async () => {
    const res = await ctx.http().get(`/reservations/availability?location=chapinero&date=${date}&party=4`);
    expect(res.status).toBe(200);
    const s = res.body.slots.find((x: { time: string }) => x.time === "19:00");
    expect(s.areas).toEqual(["salon", "terraza"]); // la barra recibe grupos de hasta 3
    expect((await ctx.http().get(`/reservations/availability?location=chapinero&date=2020-01-01&party=2`)).status).toBe(400);
    expect((await ctx.http().get(`/reservations/availability?location=chapinero&date=${date}&party=40`)).status).toBe(400);
    expect((await ctx.http().get(`/reservations/availability?location=no-existe&date=${date}&party=2`)).status).toBe(404);
  });

  let code: string;
  let token: string;
  it("crea la reserva y envía la confirmación con el enlace para gestionarla", async () => {
    const res = await book({ time: "19:00", area: "terraza", occasion: "birthday", notes: "Sin nueces", locale: "en" });
    expect(res.status).toBe(201);
    expect(res.body.code).toMatch(/^CL-[A-Z0-9]{6}$/);
    expect(res.body.area).toEqual({ slug: "terraza", name: "Terrace" });
    expect(res.body.status).toBe("CONFIRMED");
    code = res.body.code;
    token = res.body.token;
    const mail = await lastMail(ctx, (x) => x.template === "reservationConfirmed" && x.to === GUEST.email);
    expect(mail.subject).toMatch(/^Booking confirmed/);
    expect(mail.text).toContain(code);
    expect(mail.text).toContain("/en/reservations/manage?c=");
  });

  it("valida el formulario y la hora", async () => {
    expect((await book({ time: "19:00", acceptPolicy: false })).status).toBe(400);
    expect((await book({ time: "19:00", phone: "123" })).status).toBe(400);
    expect((await book({ time: "19:10" })).status).toBe(400); // no es una franja
    expect((await book({ time: "03:00" })).status).toBe(400); // cerrado
  });

  it("no deja pasar la capacidad de la zona y ofrece la lista de espera", async () => {
    for (const size of [3, 3, 3, 1]) expect((await book({ time: "20:00", area: "barra", partySize: size })).status).toBe(201);
    const full = await book({ time: "20:00", area: "barra", partySize: 1 });
    expect(full.status).toBe(409);
    expect(full.body.message).toMatch(/lista de espera/);
    // Tampoco cabe a las 19:30: esas reservas llegan mientras la mesa sigue ocupada.
    expect((await book({ time: "19:30", area: "barra", partySize: 1 })).status).toBe(409);
    const av = await ctx.http().get(`/reservations/availability?location=chapinero&date=${date}&party=1`);
    expect(av.body.slots.find((x: { time: string }) => x.time === "20:00").areas).not.toContain("barra");

    const w = await ctx.http().post("/reservations/waitlist").send({ location: "chapinero", date, time: "20:00", partySize: 1, area: "barra", name: "Luis", phone: "3007654321", email: "luis@example.com", acceptPolicy: true });
    expect(w.status).toBe(201);
    expect(w.body.position).toBeGreaterThanOrEqual(1);
    await lastMail(ctx, (x) => x.template === "waitlistJoined" && x.to === "luis@example.com");
    const dup = await ctx.http().post("/reservations/waitlist").send({ location: "chapinero", date, time: "20:00", partySize: 1, name: "Luis", phone: "3007654321", acceptPolicy: true });
    expect(dup.status).toBe(409);
  });

  it("dos personas no se quedan con el mismo último cupo", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => book({ time: "10:00", area: "barra", partySize: 3 })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(3); // 3 × 3 = 9 de 10 sillas
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
  });

  it("abre la reserva solo con el token correcto", async () => {
    const ok = await ctx.http().post("/reservations/manage").send({ code, token, lang: "es" });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ code, time: "19:00", partySize: 2, canModify: true, notes: "Sin nueces" });
    expect((await ctx.http().post("/reservations/manage").send({ code, token: token.slice(0, -2) + "xx" })).status).toBe(404);
    expect((await ctx.http().post("/reservations/manage").send({ code: "CL-AAAAAA", token })).status).toBe(404);
  });

  it("cambia la reserva y avisa con un enlace nuevo", async () => {
    const res = await ctx.http().patch("/reservations/manage").send({ code, token, date, time: "13:00", partySize: 4 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ time: "13:00", partySize: 4, durationMin: 120 });
    expect(res.body.area.slug).toBe("terraza");
    const mail = await lastMail(ctx, (x) => x.template === "reservationChanged");
    const newToken = decodeURIComponent(/[?&]t=([^&\s]+)/.exec(mail.text)![1]);
    // El enlace anterior deja de servir.
    expect((await ctx.http().post("/reservations/manage").send({ code, token })).status).toBe(404);
    token = newToken;
    expect((await ctx.http().post("/reservations/manage").send({ code, token })).status).toBe(200);
  });

  it("cancela la reserva una sola vez", async () => {
    const res = await ctx.http().post("/reservations/manage/cancel").send({ code, token });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("CANCELLED");
    expect(res.body.canModify).toBe(false);
    await lastMail(ctx, (x) => x.template === "reservationCancelled");
    expect((await ctx.http().post("/reservations/manage/cancel").send({ code, token })).status).toBe(400);
  });

  it("guarda la reserva en la cuenta cuando hay sesión", async () => {
    const user = await signup(ctx);
    expect((await book({ time: "12:30" }, user.token)).status).toBe(201);
    const mine = await ctx.http().get("/me/reservations").set(bearer(user.token));
    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(1);
    expect((await ctx.http().get("/me/reservations")).status).toBe(401);
  });

  it("respeta el interruptor de reservas del panel", async () => {
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { reservationsEnabled: false } });
    expect((await book({ time: "12:00" })).status).toBe(400);
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { reservationsEnabled: true } });
  });

  describe("panel", () => {
    let locationId: string;
    beforeAll(async () => {
      locationId = (await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "chapinero" } })).id;
    });

    it("solo los administradores ven las reservas", async () => {
      const customer = await signup(ctx);
      expect((await ctx.http().get(`/admin/reservations/day?date=${date}&location=${locationId}`).set(bearer(customer.token))).status).toBe(403);
    });

    it("muestra el día con ocupación, lista de espera y cupos que se liberan", async () => {
      let day = await ctx.http().get(`/admin/reservations/day?date=${date}&location=${locationId}`).set(bearer(admin));
      expect(day.status).toBe(200);
      expect(day.body.totals.reservations).toBe(8);
      expect(day.body.totals.cancelled).toBe(1);
      const bar = day.body.areas.find((a: { name: string }) => a.name === "Barra");
      const slot = day.body.occupancy.find((o: { time: string }) => o.time === "20:00");
      expect(slot.areas.find((a: { areaId: string }) => a.areaId === bar.id)).toEqual({ areaId: bar.id, seated: 10, capacity: 10 });
      const luis = day.body.waitlist.find((w: { name: string }) => w.name === "Luis");
      expect(luis.fitsNow).toBe(false);

      // Una cancelación en la barra libera el cupo para quien espera.
      const barRes = day.body.reservations.find((r: { time: string; partySize: number; area: string }) => r.time === "20:00" && r.partySize === 3);
      const upd = await ctx.http().patch(`/admin/reservations/${barRes.id}`).set(bearer(admin)).send({ status: "CANCELLED", notify: true });
      expect(upd.status).toBe(200);
      const cancelMail = await lastMail(ctx, (x) => x.template === "reservationCancelled" && /tuvimos que cancelar/.test(x.text));
      expect(cancelMail.to).toBe(GUEST.email);
      day = await ctx.http().get(`/admin/reservations/day?date=${date}&location=${locationId}`).set(bearer(admin));
      expect(day.body.waitlist.find((w: { name: string }) => w.name === "Luis").fitsNow).toBe(true);

      const notify = await ctx.http().patch(`/admin/waitlist/${luis.id}`).set(bearer(admin)).send({ status: "NOTIFIED" });
      expect(notify.body).toMatchObject({ status: "NOTIFIED", emailed: true });
      await lastMail(ctx, (x) => x.template === "waitlistTableReady" && x.to === "luis@example.com");
    });

    it("toma reservas por teléfono, con o sin cupo", async () => {
      const bar = (await ctx.prisma.diningArea.findFirstOrThrow({ where: { locationId, slug: "barra" } })).id;
      const base = { locationId, date, time: "20:00", partySize: 3, areaId: bar, name: "Mesa por teléfono", phone: "6015550000" };
      expect((await ctx.http().post("/admin/reservations").set(bearer(admin)).send(base)).status).toBe(201);
      expect((await ctx.http().post("/admin/reservations").set(bearer(admin)).send(base)).status).toBe(409);
      const forced = await ctx.http().post("/admin/reservations").set(bearer(admin)).send({ ...base, force: true });
      expect(forced.status).toBe(201);
      const seated = await ctx.http().patch(`/admin/reservations/${forced.body.id}`).set(bearer(admin)).send({ status: "SEATED" });
      expect(seated.body.status).toBe("SEATED");
      const moved = await ctx.http().patch(`/admin/reservations/${forced.body.id}`).set(bearer(admin)).send({ date, time: "08:00", areaId: null });
      expect(moved.status).toBe(200);
      expect(moved.body.time).toBe("08:00");
    });

    it("da el calendario del mes y busca por nombre o código", async () => {
      const month = await ctx.http().get(`/admin/reservations/month?month=${date.slice(0, 7)}&location=${locationId}`).set(bearer(admin));
      expect(month.status).toBe(200);
      expect(month.body.days.find((d: { date: string }) => d.date === date).reservations).toBeGreaterThan(3);
      const found = await ctx.http().get(`/admin/reservations/search?q=${encodeURIComponent("teléfono")}`).set(bearer(admin));
      expect(found.body.length).toBeGreaterThanOrEqual(2);
    });

    it("administra las zonas del salón", async () => {
      const created = await ctx.http().post(`/admin/locations/${locationId}/areas`).set(bearer(admin)).send({ name: "Mezanine", nameEn: "Mezzanine", slug: "mezanine", capacity: 12, maxPartySize: 6, active: true });
      expect(created.status).toBe(201);
      expect((await ctx.http().post(`/admin/locations/${locationId}/areas`).set(bearer(admin)).send({ name: "Otra", slug: "mezanine", capacity: 4, maxPartySize: 2, active: true })).status).toBe(409);
      const upd = await ctx.http().patch(`/admin/areas/${created.body.id}`).set(bearer(admin)).send({ name: "Mezanine", slug: "mezanine", capacity: 20, maxPartySize: 8, active: false });
      expect(upd.body).toMatchObject({ capacity: 20, active: false });
      expect((await ctx.http().delete(`/admin/areas/${created.body.id}`).set(bearer(admin))).status).toBe(204);
      const terraza = (await ctx.prisma.diningArea.findFirstOrThrow({ where: { locationId, slug: "salon" } })).id;
      expect((await ctx.http().delete(`/admin/areas/${terraza}`).set(bearer(admin))).status).toBe(409); // tiene reservas próximas
    });
  });

  it("envía un recordatorio por reserva para las próximas 24 horas", async () => {
    const svc = ctx.app.get(ReservationsService);
    const loc = await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "chapinero" } });
    const now = new Date();
    await ctx.prisma.reservation.create({
      data: {
        code: "CL-RECORD", manageTokenHash: "x", locationId: loc.id, startsAt: new Date(now.getTime() + 20 * 3_600_000), partySize: 2,
        name: "Recordar", email: "recordar@example.com", phone: "3000000000", createdAt: new Date(now.getTime() - 48 * 3_600_000),
      },
    });
    const first = await svc.sendReminders(now);
    expect(first).toBeGreaterThanOrEqual(1);
    await lastMail(ctx, (x) => x.template === "reservationReminder" && x.to === "recordar@example.com");
    expect(await svc.sendReminders(now)).toBe(0);
  });
});
