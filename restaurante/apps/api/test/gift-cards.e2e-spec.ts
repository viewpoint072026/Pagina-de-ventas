import { createHash } from "crypto";
import { boot, bearer, lastMail, signup, type Ctx } from "./helpers";

process.env.WOMPI_PUBLIC_KEY = "pub_test_tarjetas";
process.env.WOMPI_INTEGRITY_SECRET = "test_integrity_tarjetas";
process.env.WOMPI_EVENTS_SECRET = "test_events_tarjetas";

function wompiEvent(reference: string, amount: number, status = "APPROVED") {
  const id = "tx-" + Math.random().toString(36).slice(2);
  const timestamp = Math.floor(Date.now() / 1000);
  const checksum = createHash("sha256").update(`${id}${status}${amount * 100}${timestamp}${process.env.WOMPI_EVENTS_SECRET}`).digest("hex");
  return { event: "transaction.updated", data: { transaction: { id, reference, status, amount_in_cents: amount * 100 } }, signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum }, timestamp };
}

const BUYER = { purchaserName: "Andrés Ruiz", purchaserEmail: "andres@example.com", recipientName: "Marta Ruiz", recipientEmail: "marta@example.com", message: "Feliz día", acceptTerms: true };

describe("Tarjetas de regalo (e2e)", () => {
  let ctx: Ctx;
  let admin: string;
  beforeAll(async () => {
    ctx = await boot();
    admin = (await signup(ctx, { admin: true })).token;
  });
  afterAll(async () => ctx.app.close());

  it("muestra montos y solo pasarelas en línea", async () => {
    const res = await ctx.http().get("/gift-cards/options");
    expect(res.body.amounts).toContain(100_000);
    expect(res.body.paymentMethods.map((m: { method: string }) => m.method)).toEqual(["WOMPI"]);
  });

  it("compra en línea: queda pendiente, se activa con el pago y llega al destinatario", async () => {
    expect((await ctx.http().post("/gift-cards").send({ ...BUYER, amount: 10_000, method: "WOMPI" })).status).toBe(400);
    expect((await ctx.http().post("/gift-cards").send({ ...BUYER, amount: 100_000, method: "COD" })).status).toBe(400);
    const res = await ctx.http().post("/gift-cards").send({ ...BUYER, amount: 100_000, method: "WOMPI" });
    expect(res.status).toBe(201);
    expect(res.body.action.type).toBe("redirect");
    const pending = await ctx.http().get(`/gift-cards/purchases/${res.body.id}?token=${res.body.token}`);
    expect(pending.body).toMatchObject({ status: "PENDING_PAYMENT", code: null });

    const card = await ctx.prisma.giftCard.findUniqueOrThrow({ where: { id: res.body.id } });
    expect((await ctx.http().get(`/gift-cards/balance?code=${card.code}`)).status).toBe(404);
    expect((await ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(card.paymentReference!, 100_000))).body.applied).toBe(true);
    // Notificación repetida: no duplica el saldo.
    await ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(card.paymentReference!, 100_000));

    const gift = await lastMail(ctx, (m) => m.template === "giftCard" && m.to === "marta@example.com");
    expect(gift.text).toContain(card.code);
    await lastMail(ctx, (m) => m.template === "giftCardReceipt" && m.to === "andres@example.com");
    const active = await ctx.http().get(`/gift-cards/purchases/${res.body.id}?token=${res.body.token}`);
    expect(active.body).toMatchObject({ status: "ACTIVE", code: card.code });
    const tx = await ctx.prisma.giftCardTransaction.findMany({ where: { giftCardId: card.id } });
    expect(tx).toHaveLength(1);

    // El saldo se consulta con o sin guiones; el código se muestra enmascarado.
    const bal = await ctx.http().get(`/gift-cards/balance?code=${card.code.replace(/-/g, " ").toLowerCase()}`);
    expect(bal.body).toMatchObject({ balance: 100_000, expired: false });
    expect(bal.body.code).toContain("••••");
    const expires = new Date(bal.body.expiresAt).getTime() - Date.now();
    expect(expires).toBeGreaterThan(364 * 86_400_000);
  });

  it("envío programado: el destinatario lo recibe en la fecha elegida", async () => {
    const sendDate = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    const res = await ctx.http().post("/gift-cards").send({ ...BUYER, recipientEmail: "programada@example.com", amount: 50_000, method: "WOMPI", sendDate });
    const card = await ctx.prisma.giftCard.findUniqueOrThrow({ where: { id: res.body.id } });
    await ctx.http().post("/payments/webhooks/wompi").send(wompiEvent(card.paymentReference!, 50_000));
    await lastMail(ctx, (m) => m.template === "giftCardReceipt" && m.text.includes("50.000"));
    expect(ctx.mail.outbox.some((m) => m.to === "programada@example.com")).toBe(false);
    await ctx.prisma.giftCard.update({ where: { id: card.id }, data: { sendAt: new Date(Date.now() - 1000) } });
    const svc = ctx.app.get((await import("../src/gift-cards/gift-cards.service")).GiftCardsService);
    expect(await svc.deliverScheduled()).toBe(1);
    await lastMail(ctx, (m) => m.to === "programada@example.com" && m.template === "giftCard");
  });

  it("panel: vende en el restaurante, descuenta consumos sin pasarse del saldo y anula", async () => {
    expect((await ctx.http().get("/admin/gift-cards")).status).toBe(401);
    const issued = await ctx.http().post("/admin/gift-cards").set(bearer(admin)).send({ amount: 80_000, purchaserName: "Caja", purchaserEmail: "caja@example.com", recipientName: "Pedro", sendEmail: false });
    expect(issued.status).toBe(201);
    expect(issued.body).toMatchObject({ status: "ACTIVE", balance: 80_000, issuedByAdmin: true });

    const r1 = await ctx.http().post(`/admin/gift-cards/${issued.body.id}/redeem`).set(bearer(admin)).send({ amount: 30_000, note: "Mesa 4" });
    expect(r1.body.balance).toBe(50_000);
    const over = await ctx.http().post(`/admin/gift-cards/${issued.body.id}/redeem`).set(bearer(admin)).send({ amount: 60_000 });
    expect(over.status).toBe(400);
    const r2 = await ctx.http().post(`/admin/gift-cards/${issued.body.id}/redeem`).set(bearer(admin)).send({ amount: 50_000 });
    expect(r2.body).toMatchObject({ balance: 0, status: "REDEEMED" });
    expect(r2.body.transactions).toHaveLength(3);

    const other = await ctx.http().post("/admin/gift-cards").set(bearer(admin)).send({ amount: 40_000, purchaserName: "Caja", purchaserEmail: "caja@example.com", recipientName: "Ana", recipientEmail: "ana@example.com", sendEmail: true });
    await lastMail(ctx, (m) => m.to === "ana@example.com" && m.template === "giftCard");
    const cancelled = await ctx.http().post(`/admin/gift-cards/${other.body.id}/cancel`).set(bearer(admin));
    expect(cancelled.body).toMatchObject({ status: "CANCELLED", balance: 0 });

    const list = await ctx.http().get("/admin/gift-cards?q=pedro").set(bearer(admin));
    expect(list.body.items).toHaveLength(1);
    expect(list.body.stats.soldCount).toBeGreaterThanOrEqual(3);
  });

  it("la tarjeta demo existe para probar la consulta de saldo", async () => {
    const res = await ctx.http().get("/gift-cards/balance?code=CL-CASA-LENA-2027");
    expect(res.body).toMatchObject({ balance: 92_000, initialAmount: 150_000 });
  });
});
