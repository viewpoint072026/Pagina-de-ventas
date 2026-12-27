import { Inject, Injectable, Logger } from "@nestjs/common";
import type { PaymentMethod } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { MercadoPagoProvider } from "./providers/mercadopago.provider";
import { PayuProvider } from "./providers/payu.provider";
import type { PaymentProvider, PaymentUpdate } from "./providers/provider";
import { VenueProvider } from "./providers/venue.provider";
import { WompiProvider } from "./providers/wompi.provider";

export const PAYMENT_PROVIDERS = Symbol("PAYMENT_PROVIDERS");

export function createProviders(cfg: AppConfig): PaymentProvider[] {
  return [new WompiProvider(cfg.payments.wompi), new MercadoPagoProvider(cfg.payments.mercadopago), new PayuProvider(cfg.payments.payu), new VenueProvider(cfg.payments.payAtVenue)];
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = { WOMPI: "Wompi", MERCADOPAGO: "Mercado Pago", PAYU: "PayU", COD: "Pago en el restaurante" };
export const SLUG_OF: Record<PaymentMethod, string> = { WOMPI: "wompi", MERCADOPAGO: "mercadopago", PAYU: "payu", COD: "cod" };

/** Quien recibe las notificaciones de pago de las referencias con su prefijo (EV-, GC-, y en la tarea 5 los pedidos). */
export type PaymentTarget = {
  prefix: string;
  apply(method: PaymentMethod, update: PaymentUpdate, source: "webhook" | "return"): Promise<{ ok: boolean }>;
};

/** Registro de pasarelas. Solo se ofrecen las que tienen credenciales. */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger("Payments");
  private readonly targets: PaymentTarget[] = [];

  constructor(
    @Inject(PAYMENT_PROVIDERS) private readonly providers: PaymentProvider[],
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  get(method: PaymentMethod) {
    return this.providers.find((p) => p.method === method);
  }

  bySlug(slug: string) {
    return this.providers.find((p) => SLUG_OF[p.method] === slug && p.method !== "COD");
  }

  /** Pasarelas en línea configuradas (para tarjetas de regalo y eventos pagados). */
  online() {
    return this.providers.filter((p) => p.method !== "COD" && p.configured());
  }

  /**
   * Métodos para mostrar al pagar. `venue` incluye «pagar en el restaurante» (solo eventos)
   * con el motivo si el total supera el tope.
   */
  methods(opts: { total?: number; venue?: boolean } = {}) {
    return this.providers
      .filter((p) => p.configured() && (opts.venue || p.method !== "COD"))
      .map((p) => {
        const max = p instanceof VenueProvider ? p.maxTotal() : undefined;
        const available = !(max && opts.total && opts.total > max);
        return { method: p.method, label: p.label, description: p.description, online: p.method !== "COD", available, maxTotal: max ?? null };
      });
  }

  /** Estado de las pasarelas (para el panel). */
  status() {
    return this.providers.map((p) => ({ method: p.method, label: p.label, configured: p.configured() }));
  }

  holdMinutes() {
    return this.cfg.payments.holdMinutes;
  }

  context(returnPath: string, method: PaymentMethod, restaurantName: string) {
    return { returnUrl: `${this.cfg.webUrl}${returnPath}`, notifyUrl: `${this.cfg.apiPublicUrl}/payments/webhooks/${SLUG_OF[method]}`, restaurantName };
  }

  registerTarget(target: PaymentTarget) {
    if (!this.targets.some((t) => t.prefix === target.prefix)) this.targets.push(target);
  }

  /** Entrega la actualización al módulo dueño de la referencia. */
  async dispatch(method: PaymentMethod, update: PaymentUpdate, source: "webhook" | "return") {
    const target = this.targets.find((t) => update.reference.startsWith(t.prefix));
    if (!target) {
      this.logger.warn(`Notificación de ${method} para una referencia desconocida: ${update.reference}`);
      return { ok: false };
    }
    return target.apply(method, update, source);
  }
}
