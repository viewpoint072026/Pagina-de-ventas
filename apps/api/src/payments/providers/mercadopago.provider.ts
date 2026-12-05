import { Logger } from "@nestjs/common";
import type { Order } from "@prisma/client";
import { createHmac } from "crypto";
import type { Request } from "express";
import type { AppConfig } from "../../config";
import { safeEqualHex } from "../../common/crypto";
import type { CheckoutContext, PaymentAction, PaymentProvider, PaymentUpdate } from "./provider";

type MpCfg = AppConfig["payments"]["mercadopago"];
const STATUS: Record<string, PaymentUpdate["status"]> = {
  approved: "APPROVED",
  authorized: "PENDING",
  pending: "PENDING",
  in_process: "PENDING",
  in_mediation: "PENDING",
  rejected: "DECLINED",
  cancelled: "VOIDED",
  refunded: "REFUNDED",
  charged_back: "REFUNDED",
};

type MpPayment = { id: number; status: string; external_reference: string; transaction_amount: number; currency_id: string };

/**
 * Mercado Pago · Checkout Pro (preferencias).
 * Webhook: x-signature "ts=…,v1=…" = HMAC-SHA256(secreto, "id:{data.id};request-id:{x-request-id};ts:{ts};").
 * Tras validar, el estado se lee siempre de la API (fuente de verdad), no del cuerpo.
 */
export class MercadoPagoProvider implements PaymentProvider {
  readonly method = "MERCADOPAGO" as const;
  readonly label = "Mercado Pago";
  readonly description = "Tarjetas, PSE, Efecty y saldo en Mercado Pago";
  private readonly logger = new Logger("MercadoPago");

  constructor(private readonly cfg: MpCfg) {}

  configured() {
    return Boolean(this.cfg.accessToken && this.cfg.webhookSecret);
  }

  private headers() {
    return { Authorization: `Bearer ${this.cfg.accessToken}`, "Content-Type": "application/json" };
  }

  async createCheckout(order: Order, ctx: CheckoutContext): Promise<PaymentAction> {
    const res = await fetch(`${this.cfg.apiUrl}/checkout/preferences`, {
      method: "POST",
      headers: { ...this.headers(), "X-Idempotency-Key": order.paymentReference },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        items: [{ id: order.number, title: `${ctx.storeName} · Pedido ${order.number}`, quantity: 1, unit_price: order.total, currency_id: "COP" }],
        payer: { email: order.email, name: order.firstName, surname: order.lastName },
        external_reference: order.paymentReference,
        back_urls: { success: ctx.returnUrl, failure: ctx.returnUrl, pending: ctx.returnUrl },
        auto_return: "approved",
        notification_url: ctx.notifyUrl,
        statement_descriptor: ctx.storeName.slice(0, 22),
        expiration_date_to: order.paymentExpiresAt?.toISOString(),
        expires: Boolean(order.paymentExpiresAt),
      }),
    });
    if (!res.ok) {
      this.logger.error(`No se pudo crear la preferencia (${res.status})`);
      throw new Error("Mercado Pago no respondió");
    }
    const pref = (await res.json()) as { init_point: string };
    return { type: "redirect", url: pref.init_point };
  }

  static manifest(dataId: string, requestId: string, ts: string) {
    return `id:${dataId};request-id:${requestId};ts:${ts};`;
  }

  async parseWebhook(req: Request): Promise<PaymentUpdate | null> {
    const sig = String(req.get("x-signature") ?? "");
    const requestId = String(req.get("x-request-id") ?? "");
    const parts = Object.fromEntries(sig.split(",").map((kv) => kv.trim().split("=", 2) as [string, string]));
    const rawId = String((req.query["data.id"] as string) ?? (req.body as { data?: { id?: string } })?.data?.id ?? "");
    const dataId = /^[a-z0-9]+$/i.test(rawId) ? rawId.toLowerCase() : "";
    if (!parts.ts || !parts.v1 || !dataId) return null;
    const expected = createHmac("sha256", this.cfg.webhookSecret).update(MercadoPagoProvider.manifest(dataId, requestId, parts.ts)).digest("hex");
    if (!/^[0-9a-f]{64}$/.test(parts.v1) || !safeEqualHex(expected, parts.v1)) {
      this.logger.warn("Notificación con firma inválida");
      return null;
    }
    const type = String((req.body as { type?: string })?.type ?? req.query.type ?? "");
    if (type !== "payment") return null;
    return this.getPayment(dataId);
  }

  private async getPayment(id: string): Promise<PaymentUpdate | null> {
    const res = await fetch(`${this.cfg.apiUrl}/v1/payments/${encodeURIComponent(id)}`, { headers: this.headers(), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const p = (await res.json()) as MpPayment;
    if (p.currency_id !== "COP") return null;
    return { reference: p.external_reference, status: STATUS[p.status] ?? "PENDING", transactionId: String(p.id), amount: Math.round(p.transaction_amount), raw: { id: p.id, status: p.status } };
  }

  /** Al volver del checkout, Mercado Pago añade payment_id a la URL. */
  async fetchStatus(order: Order, paymentId?: string): Promise<PaymentUpdate | null> {
    const id = paymentId ?? order.providerTransactionId;
    if (!id || !/^\d{3,24}$/.test(id)) return null;
    const u = await this.getPayment(id);
    return u && u.reference === order.paymentReference ? u : null;
  }
}
