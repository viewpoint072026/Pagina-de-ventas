import { createHash, randomUUID } from "crypto";
import { OrdersService } from "../src/orders/orders.service";
import { boot, bearer, lastMail, signup, type Ctx } from "./helpers";

process.env.WOMPI_PUBLIC_KEY = "pub_test_pedidos";
process.env.WOMPI_INTEGRITY_SECRET = "test_integrity_pedidos";
process.env.WOMPI_EVENTS_SECRET = "test_events_pedidos";

function wompiEvent(reference: string, amount: number, status = "APPROVED", id = "tx-" + Math.random().toString(36).slice(2)) {
  const data = { transaction: { id, reference, status, amount_in_cents: amount * 100 } };
  const timestamp = Math.floor(Date.now() / 1000);
  const properties = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
  const checksum = createHash("sha256").update(`${id}${status}${amount * 100}${timestamp}${process.env.WOMPI_EVENTS_SECRET}`).digest("hex");
  return { event: "transaction.updated", data, signature: { properties, checksum }, timestamp };
}

describe("Pedidos (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  let zoneId: string;
  let options: Record<string, string>;
  let n = 0;

  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
    // Abierto siempre y platos de todo el día: la prueba no depende de la hora en que corre.
    const locations = await ctx.prisma.location.findMany();
    await ctx.prisma.specialDay.deleteMany();
    await ctx.prisma.openingHours.deleteMany();
    await ctx.prisma.openingHours.createMany({ data: locations.flatMap((l) => [0, 1, 2, 3, 4, 5, 6].flatMap((dayOfWeek) => [{ locationId: l.id, dayOfWeek, open: "00:00", close: "12:00" }, { locationId: l.id, dayOfWeek, open: "11:00", close: "02:00" }])) });
    await ctx.prisma.menuCategory.updateMany({ data: { services: [] } });
    await ctx.prisma.dish.updateMany({ data: { services: [] } });
    const res = await ctx.http().get("/orders/options");
    zoneId = res.body.locations[0].zones[0].id;
    const burger = await ctx.http().get("/menu/dishes/hamburguesa-lena");
    options = Object.fromEntries(burger.body.modifierGroups.flatMap((g: { options: { id: string; name: string }[] }) => g.options.map((o) => [o.name, o.id])));
  });
  afterAll(async () => ctx.app.close());

  const burger = (quantity = 1, extra: string[] = []) => ({ dish: "hamburguesa-lena", quantity, options: [options["Medio"], options["Papas rústicas"], ...extra.map((e) => options[e])] });
  const quote = (body: object) => ctx.http().post("/orders/quote").send({ location: "chapinero", type: "PICKUP", items: [burger()], ...body });
  const person = () => ({ name: "Laura Gómez", email: `laura${++n}@example.com`, phone: `300 123 ${String(1000 + n)}`, acceptTerms: true, idempotencyKey: randomUUID() });
  const place = async (body: object) => {
    const q = await quote(Object.fromEntries(Object.entries(body).filter(([k]) => !["method", "line1", "neighborhood", "email", "phone", "idempotencyKey"].includes(k))));
    return ctx.http().post("/orders").send({ location: "chapinero", type: "PICKUP", items: [burger()], ...person(), expectedTotal: q.body.total, ...body });
  };
  const row = (number: string) => ctx.prisma.order.findUniqueOrThrow({ where: { number }, include: { items: true, events: true } });
  const track = (o: { number: string; token: string }) => ctx.http().get(`/orders/${o.number}?token=${o.token}`);
  const move = (id: string, status: string, reason?: string) => ctx.http().patch(`/admin/orders/${id}/status`).set(bearer(admin)).send({ status, reason });

  it("cotiza con opciones, domicilio, propina y cupón; los valores salen de la base", async () => {
    const dish = await ctx.prisma.dish.findUniqueOrThrow({ where: { slug: "hamburguesa-lena" } });
    const q = await quote({ type: "DELIVERY", zoneId, items: [burger(2, ["Tocineta", "Sin cebolla"])], tipPercent: 10, coupon: "bienvenida10" });
    const subtotal = (dish.price + 4_000) * 2;
    const fee = subtotal >= 90_000 ? 0 : 4_900;
    const discount = Math.floor(subtotal / 10);
    expect(q.body.problems).toEqual([]);
    expect(q.body).toMatchObject({ subtotal, deliveryFee: fee, discount, coupon: "BIENVENIDA10", tip: Math.round(subtotal / 1000) * 100 });
    expect(q.body.total).toBe(subtotal + fee - discount + q.body.tip);
    expect(q.body.lines[0].options).toEqual(["Medio", "Tocineta", "Sin cebolla", "Papas rústicas"]);
    const en = await quote({ locale: "en" });
    expect(en.body.lines[0].options).toEqual(["Medium rare", "Rustic fries"]);
  });

  it("explica lo que impide pedir", async () => {
    const codes = async (body: object) => (await quote(body)).body.problems.map((p: { code: string }) => p.code);
    expect(await codes({ type: "DELIVERY" })).toEqual(["zone"]);
    expect(await codes({ type: "DELIVERY", zoneId, items: [{ dish: "pandebono", quantity: 1, options: [] }] })).toEqual(["minOrder"]);
    expect(await codes({ items: [{ dish: "hamburguesa-lena", quantity: 1, options: [] }] })).toEqual(["options"]);
    expect(await codes({ items: [{ dish: "bandeja-paisa", quantity: 1, options: [] }] })).toContain("dish");
    expect(await codes({ items: [{ dish: "no-existe", quantity: 1, options: [] }] })).toContain("dish");
    expect(await codes({ coupon: "NOEXISTE" })).toEqual(["coupon"]);
    expect(await codes({ type: "DELIVERY", zoneId, coupon: "RECOGEENTIENDA", items: [burger(2)] })).toEqual(["coupon"]);
    expect(await codes({ giftCard: "CL-AAAA-BBBB-CCCC" })).toEqual(["giftCard"]);
    expect(await codes({ scheduledFor: new Date(Date.now() + 90 * 86_400_000).toISOString() })).toEqual(["schedule"]);
    await ctx.prisma.dish.update({ where: { slug: "pandebono" }, data: { services: ["CAFE"] } });
    const slots = await ctx.http().get("/orders/slots?location=chapinero&type=PICKUP");
    const dinner = slots.body.days[1].slots.find((s: { time: string }) => s.time === "20:00").at;
    expect(await codes({ scheduledFor: dinner, items: [{ dish: "pandebono", quantity: 1, options: [] }] })).toEqual(["service"]);
    await ctx.prisma.dish.update({ where: { slug: "pandebono" }, data: { services: [] } });
  });

  it("contra entrega: entra a la cocina, avisa por correo y se sigue con el enlace", async () => {
    const res = await place({ type: "DELIVERY", zoneId, method: "COD", line1: "Calle 1 # 2-3", neighborhood: "rosales", tipPercent: 10 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: "RECEIVED", action: { type: "none" } });
    const o = await row(res.body.number);
    expect(o).toMatchObject({ paymentMethod: "COD", paymentStatus: "PENDING", paidAt: null, city: "Bogotá" });
    const mail = await lastMail(ctx, (m) => m.template === "orderReceived" && m.to === o.email);
    expect(mail.text).toContain("/pedidos/seguimiento?pedido=");
    expect(mail.text).toContain("Pagas al recibir");
    await lastMail(ctx, (m) => m.template === "orderNotify" && m.subject.includes(o.number));

    expect((await track(res.body)).body).toMatchObject({ status: "RECEIVED", canCancel: true, total: o.total, address: "Calle 1 # 2-3, rosales, Bogotá" });
    expect((await track({ number: o.number, token: "x".repeat(43) })).status).toBe(404);

    const before = await ctx.prisma.dish.findUniqueOrThrow({ where: { slug: "hamburguesa-lena" } });
    expect((await move(o.id, "PREPARING")).body.status).toBe("PREPARING");
    expect((await track(res.body)).body.canCancel).toBe(false);
    expect((await ctx.http().post(`/orders/${o.number}/cancel?token=${res.body.token}`)).status).toBe(403);
    expect((await move(o.id, "OUT_FOR_DELIVERY")).body.status).toBe("OUT_FOR_DELIVERY");
    await lastMail(ctx, (m) => m.template === "orderReady" && m.to === o.email);
    expect((await move(o.id, "PREPARING")).status).toBe(400);
    const done = await move(o.id, "DELIVERED");
    expect(done.body).toMatchObject({ status: "DELIVERED", paymentStatus: "APPROVED" });
    expect(done.body.accessTokenHash).toBeUndefined();
    expect((await move(o.id, "READY")).status).toBe(400);
    expect((await ctx.prisma.dish.findUniqueOrThrow({ where: { slug: "hamburguesa-lena" } })).soldCount).toBe(before.soldCount + 1);
  });

  it("no cobra un precio distinto al que vio el cliente ni acepta un barrio de otra zona", async () => {
    expect((await place({ method: "COD", expectedTotal: 1000 })).status).toBe(409);
    expect((await place({ type: "DELIVERY", zoneId, method: "COD", line1: "Calle 1 # 2-3", neighborhood: "Usaquén" })).status).toBe(400);
    expect((await place({ type: "DELIVERY", zoneId, method: "COD", neighborhood: "Rosales" })).status).toBe(400);
    expect((await place({ items: [burger(15)], method: "COD" })).status).toBe(400); // pasa el tope contra entrega
    expect((await place({})).status).toBe(400); // sin medio de pago
  });

  it("el mismo envío repetido no crea dos pedidos", async () => {
    const idempotencyKey = randomUUID();
    const body = { ...person(), idempotencyKey, location: "chapinero", type: "PICKUP", items: [burger()], method: "COD", expectedTotal: (await quote({})).body.total };
    const [a, b] = await Promise.all([1, 2].map(() => ctx.http().post("/orders").send(body)));
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.number).toBe(b.body.number);
    expect(await ctx.prisma.order.count({ where: { idempotencyKey } })).toBe(1);
  });

  it("pago en línea: espera la notificación firmada, rechaza montos distintos y permite reintentar", async () => {
    const res = await place({ method: "WOMPI", locale: "en" });
    expect(res.body.status).toBe("PENDING_PAYMENT");
    const url = new URL(res.body.action.url);
    const o = await row(res.body.number);
    expect(url.searchParams.get("reference")).toBe(o.paymentReference);
    expect(url.searchParams.get("redirect-url")).toContain("/en/order/tracking?pedido=");

    const hook = (ref: string, amount: number, status?: string, id?: string) => ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(ref, amount, status, id));
    expect((await hook(o.paymentReference, 100)).body.applied).toBe(false);
    await hook(o.paymentReference, o.total, "DECLINED");
    expect((await track(res.body)).body).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "DECLINED" });

    const retry = await ctx.http().post(`/orders/${o.number}/pay?token=${res.body.token}`).send({ method: "WOMPI" });
    const second = new URL(retry.body.action.url).searchParams.get("reference")!;
    expect(second).toBe(`${o.paymentReference}-2`);
    // Un rechazo atrasado del primer intento no toca el segundo.
    await hook(o.paymentReference, o.total, "DECLINED", "tx-vieja");
    expect((await track(res.body)).body.paymentStatus).toBe("PENDING");

    expect((await hook(second, o.total, "APPROVED", "tx-buena")).body.applied).toBe(true);
    expect((await track(res.body)).body).toMatchObject({ status: "RECEIVED", paid: true, canCancel: false });
    const mail = await lastMail(ctx, (m) => m.template === "orderReceived" && m.to === o.email);
    expect(mail.subject).toContain("received");
    // La misma notificación repetida no cambia nada; un segundo cobro queda anotado una sola vez.
    await hook(second, o.total, "APPROVED", "tx-buena");
    await hook(o.paymentReference, o.total, "APPROVED", "tx-doble");
    await hook(o.paymentReference, o.total, "APPROVED", "tx-doble");
    expect((await row(o.number)).events.filter((e) => e.type === "duplicate")).toHaveLength(1);
    // Reembolsar el cobro doble no cancela el pedido; reembolsar el bueno, sí.
    await hook(o.paymentReference, o.total, "VOIDED", "tx-doble");
    expect((await row(o.number)).status).toBe("RECEIVED");
    expect((await move(o.id, "REFUNDED")).body).toMatchObject({ status: "REFUNDED", paymentStatus: "REFUNDED" });
  });

  it("sin pagar a tiempo se cancela y devuelve cupón y tarjeta de regalo una sola vez; el pago tardío queda por resolver", async () => {
    const card = () => ctx.prisma.giftCard.findUniqueOrThrow({ where: { code: "CL-CASA-LENA-2027" } });
    const uses = async () => (await ctx.prisma.coupon.findUniqueOrThrow({ where: { code: "RECOGEENTIENDA" } })).usedCount;
    await ctx.prisma.giftCard.update({ where: { code: "CL-CASA-LENA-2027" }, data: { balance: 10_000 } });
    const used = await uses();
    const res = await place({ method: "WOMPI", items: [burger(2)], coupon: "RECOGEENTIENDA", giftCard: "clcasalena2027" });
    expect(res.status).toBe(201);
    const o = await row(res.body.number);
    expect(o).toMatchObject({ giftCardAmount: 10_000, discount: 5_000 });
    expect((await card()).balance).toBe(0);
    expect(await uses()).toBe(used + 1);

    const svc = ctx.app.get(OrdersService);
    expect(await svc.expireUnpaid()).toBe(0);
    await ctx.prisma.order.update({ where: { id: o.id }, data: { holdUntil: new Date(Date.now() - 1000) } });
    const both = await Promise.all([svc.expireUnpaid(), svc.expireUnpaid()]);
    expect(both.reduce((a, b) => a + b)).toBe(1);
    expect(await card()).toMatchObject({ balance: 10_000, status: "ACTIVE" });
    expect(await uses()).toBe(used);

    await ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(o.paymentReference, o.total - 10_000));
    const board = await ctx.http().get("/admin/orders/board").set(bearer(admin));
    expect(board.body.attention.map((x: { number: string }) => x.number)).toEqual([o.number]);
    expect((await move(o.id, "RECEIVED")).body.status).toBe("RECEIVED");
    expect((await card()).balance).toBe(0);
    expect(await uses()).toBe(used + 1);
  });

  it("una tarjeta de regalo que alcanza paga todo el pedido; al cancelarlo vuelve el saldo", async () => {
    await ctx.prisma.giftCard.update({ where: { code: "CL-CASA-LENA-2027" }, data: { balance: 200_000, status: "ACTIVE" } });
    const res = await place({ giftCard: "CL-CASA-LENA-2027" });
    expect(res.body.status).toBe("RECEIVED");
    const o = await row(res.body.number);
    expect(o).toMatchObject({ paymentMethod: null, paymentStatus: "APPROVED", giftCardAmount: o.total });
    const cancelled = await ctx.http().post(`/orders/${o.number}/cancel?token=${res.body.token}`);
    expect(cancelled.body.status).toBe("CANCELLED");
    expect((await ctx.prisma.giftCard.findUniqueOrThrow({ where: { code: "CL-CASA-LENA-2027" } })).balance).toBe(200_000);
  });

  it("cupones: primer pedido por cliente y tope de usos aunque lleguen a la vez", async () => {
    const same = { email: "primera@example.com", phone: "3009998877" };
    const items = [burger(2)];
    expect((await place({ items, method: "COD", coupon: "BIENVENIDA10", ...same })).status).toBe(201);
    expect((await place({ items, method: "COD", coupon: "BIENVENIDA10", ...same, email: "otra@example.com" })).status).toBe(409);

    const body = { code: "unico-1", type: "FIXED", value: 2000, minSubtotal: 0, maxUses: 1, firstOrderOnly: false, active: true };
    expect((await ctx.http().post("/admin/coupons").send(body)).status).toBe(401);
    expect((await ctx.http().post("/admin/coupons").set(bearer(admin)).send({ ...body, type: "PERCENT", value: 95 })).status).toBe(400);
    const c = await ctx.http().post("/admin/coupons").set(bearer(admin)).send({ ...body, startsOn: "2026-01-01", endsOn: "2099-12-31" });
    expect(c.body.code).toBe("UNICO-1");
    expect((await ctx.http().post("/admin/coupons").set(bearer(admin)).send(body)).status).toBe(409);
    const total = (await quote({ coupon: "UNICO-1" })).body.total;
    const both = await Promise.all([1, 2].map(() => ctx.http().post("/orders").send({ ...person(), location: "chapinero", type: "PICKUP", items: [burger()], method: "COD", coupon: "UNICO-1", expectedTotal: total })));
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    const list = await ctx.http().get("/admin/coupons").set(bearer(admin));
    expect(list.body.find((x: { code: string }) => x.code === "UNICO-1")).toMatchObject({ usedCount: 1, startsOn: "2026-01-01", endsOn: "2099-12-31" });
    expect((await ctx.http().delete(`/admin/coupons/${c.body.id}`).set(bearer(admin))).status).toBe(409);
  });

  it("programa un pedido y lo guarda en la cuenta", async () => {
    const slots = await ctx.http().get("/orders/slots?location=chapinero&type=PICKUP");
    const at = slots.body.days[1].slots[20].at;
    const user = await signup(ctx);
    const total = (await quote({ scheduledFor: at })).body.total;
    const res = await ctx.http().post("/orders").set(bearer(user.token)).send({ ...person(), location: "chapinero", type: "PICKUP", items: [burger()], method: "COD", scheduledFor: at, expectedTotal: total });
    expect(res.status).toBe(201);
    const mine = await ctx.http().get("/me/orders").set(bearer(user.token));
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ number: res.body.number, scheduledFor: at, estimatedAt: at });
  });

  it("panel: historial, zonas de domicilio y pedidos apagados", async () => {
    expect((await ctx.http().get("/admin/orders/board")).status).toBe(401);
    const list = await ctx.http().get("/admin/orders?type=DELIVERY&status=DELIVERED&q=laura").set(bearer(admin));
    expect(list.body).toMatchObject({ total: 1, page: 1 });
    const loc = await ctx.prisma.location.findUniqueOrThrow({ where: { slug: "chapinero" } });
    const zone = { name: "Cedritos", neighborhoods: ["Cedritos", " Cedritos ", "Lisboa"], fee: 9_900, minOrder: 60_000, freeFrom: "", etaMinutes: 60, active: true };
    const z = await ctx.http().post(`/admin/locations/${loc.id}/delivery-zones`).set(bearer(admin)).send(zone);
    expect(z.body).toMatchObject({ neighborhoods: ["Cedritos", "Lisboa"], freeFrom: null });
    expect((await ctx.http().put(`/admin/delivery-zones/${z.body.id}`).set(bearer(admin)).send({ ...zone, active: false })).body.active).toBe(false);
    expect((await ctx.http().get("/orders/options")).body.locations[0].zones.some((x: { name: string }) => x.name === "Cedritos")).toBe(false);
    expect((await ctx.http().delete(`/admin/delivery-zones/${z.body.id}`).set(bearer(admin))).status).toBe(204);
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { pickupEnabled: false } });
    expect((await quote({})).body.problems[0].code).toBe("module");
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { pickupEnabled: true } });
  });
});
