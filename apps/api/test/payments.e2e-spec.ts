import { createHash, createHmac } from "crypto";
import { ADDRESS, CUSTOMER, boot, variantWithStock, type Ctx } from "./helpers";

// Credenciales ficticias de prueba (nunca reales): habilitan los adaptadores.
process.env.WOMPI_PUBLIC_KEY = "pub_test_dummy";
process.env.WOMPI_INTEGRITY_SECRET = "test_integrity_dummy";
process.env.WOMPI_EVENTS_SECRET = "test_events_dummy";
process.env.MERCADOPAGO_ACCESS_TOKEN = "TEST-dummy-token";
process.env.MERCADOPAGO_WEBHOOK_SECRET = "mp_secret_dummy";
process.env.MERCADOPAGO_API_URL = "https://mp.invalid";
process.env.PAYU_MERCHANT_ID = "508029";
process.env.PAYU_ACCOUNT_ID = "512321";
process.env.PAYU_API_KEY = "payu_dummy_key";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const md5 = (s: string) => createHash("md5").update(s).digest("hex");

describe("Pasarelas de pago (e2e)", () => {
  let ctx: Ctx;
  const realFetch = global.fetch;
  beforeAll(async () => {
    ctx = await boot();
  });
  afterAll(async () => {
    global.fetch = realFetch;
    await ctx.app.close();
  });

  async function newOrder(paymentMethod: string) {
    const v = await variantWithStock(ctx, 2);
    const res = await ctx.http().post("/orders").send({ items: [{ variantId: v.id, quantity: 1 }], customer: CUSTOMER, address: ADDRESS, shippingMethod: "STANDARD", paymentMethod, acceptTerms: true });
    expect(res.status).toBe(201);
    const o = await ctx.prisma.order.findUniqueOrThrow({ where: { number: res.body.order.number } });
    return { res, o, v };
  }

  it("ofrece las pasarelas configuradas en el checkout", async () => {
    const r = await ctx.http().get("/checkout/options?total=150000");
    const methods = r.body.payments.filter((p: { available: boolean }) => p.available).map((p: { method: string }) => p.method);
    expect(methods).toEqual(expect.arrayContaining(["WOMPI", "MERCADOPAGO", "PAYU", "COD"]));
  });

  describe("Wompi", () => {
    const event = (reference: string, amountCents: number, status: string, secret = "test_events_dummy") => {
      const transaction = { id: "1234-1610641025-49201", reference, status, amount_in_cents: amountCents, currency: "COP" };
      const timestamp = 1730000000;
      const props = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
      const checksum = sha256(`${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`);
      return { event: "transaction.updated", data: { transaction }, environment: "test", signature: { properties: props, checksum }, timestamp, sent_at: new Date().toISOString() };
    };

    it("firma el checkout con el secreto de integridad", async () => {
      const { res, o } = await newOrder("WOMPI");
      expect(res.body.payment.type).toBe("redirect");
      const url = new URL(res.body.payment.url);
      expect(url.searchParams.get("amount-in-cents")).toBe(String(o.total * 100));
      expect(url.searchParams.get("signature:integrity")).toBe(sha256(`${o.paymentReference}${o.total * 100}COPtest_integrity_dummy`));
    });

    it("aprueba el pedido solo con un evento firmado y con el monto correcto", async () => {
      const { o } = await newOrder("WOMPI");
      const forged = await ctx.http().post("/payments/webhooks/wompi").send(event(o.paymentReference, o.total * 100, "APPROVED", "otro-secreto"));
      expect(forged.body.applied).toBe(false);
      const wrongAmount = await ctx.http().post("/payments/webhooks/wompi").send(event(o.paymentReference, 100, "APPROVED"));
      expect(wrongAmount.body.applied).toBe(false);
      expect((await ctx.prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("PENDING_PAYMENT");

      const ok = await ctx.http().post("/payments/webhooks/wompi").send(event(o.paymentReference, o.total * 100, "APPROVED"));
      expect(ok.body.applied).toBe(true);
      const paid = await ctx.prisma.order.findUniqueOrThrow({ where: { id: o.id } });
      expect(paid.status).toBe("PAID");
      expect(paid.paymentStatus).toBe("APPROVED");
      // Idempotente: repetir la notificación no duplica eventos.
      await ctx.http().post("/payments/webhooks/wompi").send(event(o.paymentReference, o.total * 100, "APPROVED"));
      expect(await ctx.prisma.orderEvent.count({ where: { orderId: o.id, type: "payment_approved" } })).toBe(1);
    });

    it("un pago rechazado deja el pedido pendiente para reintentar", async () => {
      const { o } = await newOrder("WOMPI");
      await ctx.http().post("/payments/webhooks/wompi").send(event(o.paymentReference, o.total * 100, "DECLINED"));
      const after = await ctx.prisma.order.findUniqueOrThrow({ where: { id: o.id } });
      expect(after.status).toBe("PENDING_PAYMENT");
      expect(after.paymentStatus).toBe("DECLINED");
    });
  });

  describe("PayU", () => {
    it("firma el formulario y procesa la confirmación firmada", async () => {
      const { res, o } = await newOrder("PAYU");
      expect(res.body.payment.type).toBe("form");
      const f = res.body.payment.fields;
      expect(f.signature).toBe(md5(`payu_dummy_key~508029~${o.paymentReference}~${o.total}~COP`));

      const value = `${o.total}.00`;
      const confirmation = (state: string, key = "payu_dummy_key") => ({
        merchant_id: "508029", reference_sale: o.paymentReference, value, currency: "COP", state_pol: state, transaction_id: "abc-123",
        sign: md5(`${key}~508029~${o.paymentReference}~${o.total}.0~COP~${state}`),
      });
      const forged = await ctx.http().post("/payments/webhooks/payu").type("form").send(confirmation("4", "otra"));
      expect(forged.body.applied).toBe(false);
      const ok = await ctx.http().post("/payments/webhooks/payu").type("form").send(confirmation("4"));
      expect(ok.body.applied).toBe(true);
      expect((await ctx.prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("PAID");
    });
  });

  describe("Mercado Pago", () => {
    it("crea la preferencia y valida la firma x-signature antes de consultar el pago", async () => {
      let payment: Record<string, unknown> = {};
      global.fetch = jest.fn(async (url: string | URL | Request) => {
        const u = String(url);
        if (u.endsWith("/checkout/preferences")) return new Response(JSON.stringify({ init_point: "https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=1" }), { status: 201 });
        if (u.includes("/v1/payments/")) return new Response(JSON.stringify(payment), { status: 200 });
        return realFetch(url as string);
      }) as typeof fetch;

      const { res, o } = await newOrder("MERCADOPAGO");
      expect(res.body.payment).toEqual({ type: "redirect", url: expect.stringContaining("mercadopago.com.co") });
      payment = { id: 987654321, status: "approved", external_reference: o.paymentReference, transaction_amount: o.total, currency_id: "COP" };

      const ts = "1730000000";
      const sign = (secret: string) => `ts=${ts},v1=${createHmac("sha256", secret).update(`id:987654321;request-id:req-1;ts:${ts};`).digest("hex")}`;
      const bad = await ctx.http().post("/payments/webhooks/mercadopago?data.id=987654321&type=payment").set("x-signature", sign("otro")).set("x-request-id", "req-1").send({ type: "payment", data: { id: "987654321" } });
      expect(bad.body.applied).toBe(false);
      const ok = await ctx.http().post("/payments/webhooks/mercadopago?data.id=987654321&type=payment").set("x-signature", sign("mp_secret_dummy")).set("x-request-id", "req-1").send({ type: "payment", data: { id: "987654321" } });
      expect(ok.body.applied).toBe(true);
      expect((await ctx.prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("PAID");
    });
  });

  it("libera el inventario de los pedidos en línea vencidos", async () => {
    const { o, v } = await newOrder("WOMPI");
    const reserved = (await ctx.prisma.productVariant.findUniqueOrThrow({ where: { id: v.id } })).stock;
    await ctx.prisma.order.update({ where: { id: o.id }, data: { paymentExpiresAt: new Date(Date.now() - 1000) } });
    const { OrdersService } = await import("../src/orders/orders.service");
    await ctx.app.get(OrdersService).expireUnpaid();
    expect((await ctx.prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("CANCELLED");
    expect((await ctx.prisma.productVariant.findUniqueOrThrow({ where: { id: v.id } })).stock).toBe(reserved + 1);
  });
});
