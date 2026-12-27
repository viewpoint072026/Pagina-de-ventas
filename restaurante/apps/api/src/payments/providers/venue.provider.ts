import type { AppConfig } from "../../config";
import type { PaymentAction, PaymentProvider, PaymentUpdate } from "./provider";

/**
 * Pagar en el restaurante (método COD). No hay cobro en línea: el cupo queda apartado y el
 * equipo marca el pago desde el panel. En pedidos (tarea 5) el mismo método es «contra entrega».
 */
export class VenueProvider implements PaymentProvider {
  readonly method = "COD" as const;
  readonly label = "Pagar en el restaurante";
  readonly description = "Apartas tu cupo y pagas al llegar, en efectivo o con tarjeta";

  constructor(private readonly cfg: AppConfig["payments"]["payAtVenue"]) {}

  configured() {
    return this.cfg.enabled;
  }
  maxTotal() {
    return this.cfg.maxTotal;
  }
  async createCheckout(): Promise<PaymentAction> {
    return { type: "none" };
  }
  async parseWebhook(): Promise<PaymentUpdate | null> {
    return null;
  }
}
