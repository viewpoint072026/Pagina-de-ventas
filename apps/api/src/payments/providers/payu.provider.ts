import { Logger } from "@nestjs/common";
import type { Order } from "@prisma/client";
import { createHash } from "crypto";
import type { Request } from "express";
import type { AppConfig } from "../../config";
import { safeEqualHex } from "../../common/crypto";
import type { CheckoutContext, PaymentAction, PaymentProvider, PaymentUpdate } from "./provider";

type PayuCfg = AppConfig["payments"]["payu"];
const STATE: Record<string, PaymentUpdate["status"]> = { "4": "APPROVED", "6": "DECLINED", "5": "VOIDED", "7": "PENDING", "104": "ERROR" };

/**
 * PayU Latam · WebCheckout (formulario POST).
 * Firma: MD5(ApiKey~merchantId~referenceCode~amount~currency).
 * Página de confirmación: MD5(ApiKey~merchant_id~reference_sale~new_value~currency~state_pol),
 * donde new_value lleva un decimal si el segundo es 0 (150.00 → 150.0) y dos en otro caso.
 */
export class PayuProvider implements PaymentProvider {
  readonly method = "PAYU" as const;
  readonly label = "PayU";
  readonly description = "Tarjetas, PSE, Efecty, Baloto y otros medios";
  private readonly logger = new Logger("PayU");

  constructor(private readonly cfg: PayuCfg) {}

  configured() {
    return Boolean(this.cfg.merchantId && this.cfg.accountId && this.cfg.apiKey);
  }

  static md5 = (s: string) => createHash("md5").update(s).digest("hex");

  static confirmationValue(value: string) {
    const n = Number(value);
    const two = n.toFixed(2);
    return two.endsWith("0") ? n.toFixed(1) : two;
  }

  async createCheckout(order: Order, ctx: CheckoutContext): Promise<PaymentAction> {
    const amount = String(order.total);
    return {
      type: "form",
      url: this.cfg.checkoutUrl,
      fields: {
        merchantId: this.cfg.merchantId,
        accountId: this.cfg.accountId,
        description: `${ctx.storeName} · Pedido ${order.number}`,
        referenceCode: order.paymentReference,
        amount,
        tax: "0",
        taxReturnBase: "0",
        currency: "COP",
        signature: PayuProvider.md5(`${this.cfg.apiKey}~${this.cfg.merchantId}~${order.paymentReference}~${amount}~COP`),
        test: this.cfg.env === "production" ? "0" : "1",
        buyerEmail: order.email,
        buyerFullName: `${order.firstName} ${order.lastName}`,
        telephone: order.phone,
        shippingAddress: order.line1,
        shippingCity: order.city,
        shippingCountry: "CO",
        responseUrl: ctx.returnUrl,
        confirmationUrl: ctx.notifyUrl,
      },
    };
  }

  async parseWebhook(req: Request): Promise<PaymentUpdate | null> {
    const b = req.body as Record<string, string>;
    if (!b?.reference_sale || !b.sign || !b.state_pol || !b.value) return null;
    if (b.merchant_id !== this.cfg.merchantId) return null;
    const expected = PayuProvider.md5(`${this.cfg.apiKey}~${b.merchant_id}~${b.reference_sale}~${PayuProvider.confirmationValue(b.value)}~${b.currency}~${b.state_pol}`);
    if (!/^[0-9a-f]{32}$/i.test(b.sign) || !safeEqualHex(expected, b.sign.toLowerCase())) {
      this.logger.warn("Confirmación con firma inválida");
      return null;
    }
    if (b.currency !== "COP") return null;
    return { reference: b.reference_sale, status: STATE[b.state_pol] ?? "PENDING", transactionId: b.transaction_id, amount: Math.round(Number(b.value)), raw: { state_pol: b.state_pol, response_message_pol: b.response_message_pol } };
  }
}
