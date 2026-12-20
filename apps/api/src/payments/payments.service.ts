import { Inject, Injectable } from "@nestjs/common";
import type { PaymentMethod } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { CodProvider } from "./providers/cod.provider";
import { MercadoPagoProvider } from "./providers/mercadopago.provider";
import { PayuProvider } from "./providers/payu.provider";
import type { PaymentProvider } from "./providers/provider";
import { WompiProvider } from "./providers/wompi.provider";

export const PAYMENT_PROVIDERS = Symbol("PAYMENT_PROVIDERS");

export function createProviders(cfg: AppConfig): PaymentProvider[] {
  return [
    new WompiProvider(cfg.payments.wompi),
    new MercadoPagoProvider(cfg.payments.mercadopago),
    new PayuProvider(cfg.payments.payu),
    new CodProvider(cfg.payments.cod),
  ];
}

/** Registro de pasarelas. Solo se ofrecen las que tienen credenciales. */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PAYMENT_PROVIDERS) private readonly providers: PaymentProvider[],
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  get(method: PaymentMethod) {
    return this.providers.find((p) => p.method === method);
  }

  bySlug(slug: string) {
    const map: Record<string, PaymentMethod> = { wompi: "WOMPI", mercadopago: "MERCADOPAGO", payu: "PAYU" };
    return map[slug] ? this.get(map[slug]) : undefined;
  }

  /** Métodos para mostrar en el checkout (con el motivo si no aplica al total). */
  methods(total?: number) {
    return this.providers
      .filter((p) => p.configured())
      .map((p) => {
        const max = p instanceof CodProvider ? p.maxTotal() : undefined;
        const available = !(max && total && total > max);
        return {
          method: p.method,
          label: p.label,
          description: p.description,
          online: p.method !== "COD",
          available,
          reason: available ? undefined : `Disponible para pedidos hasta ${new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(max!)}`,
        };
      });
  }

  /** Pasarelas que faltan por configurar (para el panel de administración). */
  status() {
    return this.providers.map((p) => ({ method: p.method, label: p.label, configured: p.configured() }));
  }

  urls(orderNumber: string, token: string, slug: string) {
    return {
      returnUrl: `${this.cfg.webUrl}/checkout/resultado?pedido=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}`,
      notifyUrl: `${this.cfg.apiPublicUrl}/payments/webhooks/${slug}`,
      storeName: this.cfg.storeName,
    };
  }
}
