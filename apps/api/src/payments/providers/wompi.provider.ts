import { Logger } from "@nestjs/common";
import type { Order } from "@prisma/client";
import { createHash } from "crypto";
import type { Request } from "express";
import type { AppConfig } from "../../config";
import { safeEqualHex } from "../../common/crypto";
import type { CheckoutContext, PaymentAction, PaymentProvider, PaymentUpdate } from "./provider";

type WompiCfg = AppConfig["payments"]["wompi"];
const STATUS: Record<string, PaymentUpdate["status"]> = { APPROVED: "APPROVED", DECLINED: "DECLINED", VOIDED: "VOIDED", ERROR: "ERROR", PENDING: "PENDING" };

/** Valor anidado por ruta "transaction.id" dentro de data. */
const pick = (obj: unknown, path: string) => path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);

/**
 * Wompi (Colombia) · Web Checkout.
 * Firma de integridad: SHA256(referencia + montoEnCentavos + moneda + secretoIntegridad).
 * Eventos: SHA256(valores de signature.properties + timestamp + secretoEventos) = signature.checksum.
 * https://docs.wompi.co/docs/colombia/widget-checkout-web/ · https://docs.wompi.co/docs/colombia/eventos/
 */
export class WompiProvider implements PaymentProvider {
  readonly method = "WOMPI" as const;
  readonly label = "Wompi";
  readonly description = "Tarjeta crédito/débito, PSE, Nequi, Bancolombia y más";
  private readonly logger = new Logger("Wompi");

  constructor(private readonly cfg: WompiCfg) {}

  configured() {
    return Boolean(this.cfg.publicKey && this.cfg.integritySecret && this.cfg.eventsSecret);
  }

  private get apiBase() {
    return this.cfg.publicKey.startsWith("pub_prod_") ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1";
  }

  static integritySignature(reference: string, amountInCents: number, currency: string, secret: string) {
    return createHash("sha256").update(`${reference}${amountInCents}${currency}${secret}`).digest("hex");
  }

  async createCheckout(order: Order, ctx: CheckoutContext): Promise<PaymentAction> {
    const amountInCents = order.total * 100;
    const params = new URLSearchParams({
      "public-key": this.cfg.publicKey,
      currency: "COP",
      "amount-in-cents": String(amountInCents),
      reference: order.paymentReference,
      "signature:integrity": WompiProvider.integritySignature(order.paymentReference, amountInCents, "COP", this.cfg.integritySecret),
      "redirect-url": ctx.returnUrl,
      "customer-data:email": order.email,
      "customer-data:full-name": `${order.firstName} ${order.lastName}`.slice(0, 80),
      "customer-data:phone-number": order.phone.replace(/\D/g, "").slice(-10),
      "customer-data:phone-number-prefix": "+57",
      "shipping-address:address-line-1": order.line1,
      "shipping-address:country": "CO",
      "shipping-address:phone-number": order.phone.replace(/\D/g, "").slice(-10),
      "shipping-address:city": order.city,
      "shipping-address:region": order.department,
    });
    if (order.documentNumber && order.documentType) {
      params.set("customer-data:legal-id", order.documentNumber);
      params.set("customer-data:legal-id-type", order.documentType);
    }
    return { type: "redirect", url: `${this.cfg.checkoutUrl}?${params.toString()}` };
  }

  async parseWebhook(req: Request): Promise<PaymentUpdate | null> {
    const body = req.body as { event?: string; data?: unknown; signature?: { properties?: string[]; checksum?: string }; timestamp?: number };
    if (body?.event !== "transaction.updated" || !body.signature?.properties?.length || !body.timestamp) return null;
    const values = body.signature.properties.map((p) => String(pick(body.data, p) ?? "")).join("");
    const expected = createHash("sha256").update(`${values}${body.timestamp}${this.cfg.eventsSecret}`).digest("hex");
    const given = String(req.get("x-event-checksum") ?? body.signature.checksum ?? "").toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(given) || !safeEqualHex(expected, given)) {
      this.logger.warn("Evento con checksum inválido");
      return null;
    }
    const tx = pick(body.data, "transaction") as { id: string; reference: string; status: string; amount_in_cents: number };
    return { reference: tx.reference, status: STATUS[tx.status] ?? "PENDING", transactionId: tx.id, amount: Math.round(tx.amount_in_cents / 100), raw: body };
  }

  /** Consulta pública de una transacción por id (el que Wompi añade a la URL de retorno). */
  async fetchStatus(order: Order, transactionId?: string): Promise<PaymentUpdate | null> {
    const id = transactionId ?? order.providerTransactionId;
    if (!id || !/^[\w-]{5,64}$/.test(id)) return null;
    const res = await fetch(`${this.apiBase}/transactions/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const { data } = (await res.json()) as { data: { id: string; reference: string; status: string; amount_in_cents: number } };
    if (data.reference !== order.paymentReference) return null;
    return { reference: data.reference, status: STATUS[data.status] ?? "PENDING", transactionId: data.id, amount: Math.round(data.amount_in_cents / 100) };
  }
}
