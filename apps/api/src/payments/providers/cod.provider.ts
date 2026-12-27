import type { Order } from "@prisma/client";
import type { AppConfig } from "../../config";
import type { PaymentAction, PaymentProvider, PaymentUpdate } from "./provider";

/**
 * Pago contra entrega. No hay cobro en línea: el pedido queda pendiente de
 * confirmación y el pago se registra desde el panel al entregar.
 */
export class CodProvider implements PaymentProvider {
  readonly method = "COD" as const;
  readonly label = "Pago contra entrega";
  readonly description = "Pagas en efectivo o datáfono al recibir el pedido";

  constructor(private readonly cfg: AppConfig["payments"]["cod"]) {}

  configured() {
    return this.cfg.enabled;
  }
  maxTotal() {
    return this.cfg.maxTotal;
  }
  async createCheckout(_order: Order): Promise<PaymentAction> {
    return { type: "none" };
  }
  async parseWebhook(): Promise<PaymentUpdate | null> {
    return null;
  }
}
