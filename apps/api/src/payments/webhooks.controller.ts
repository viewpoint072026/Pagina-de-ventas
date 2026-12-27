import { Controller, HttpCode, NotFoundException, Param, Post, Req } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";
import { Public } from "../auth/decorators";
import { OrdersService } from "../orders/orders.service";
import { PaymentsService } from "./payments.service";

/**
 * Notificaciones de las pasarelas. Cada adaptador valida la firma; una
 * notificación inválida se ignora con 200 para no provocar reintentos inútiles,
 * pero no cambia nada.
 */
@Controller("payments/webhooks")
export class WebhooksController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly orders: OrdersService,
  ) {}

  @Public() @SkipThrottle()
  @HttpCode(200) @Post(":provider")
  async receive(@Param("provider") slug: string, @Req() req: Request) {
    const provider = this.payments.bySlug(slug);
    if (!provider?.configured()) throw new NotFoundException();
    const update = await provider.parseWebhook(req);
    if (!update) return { received: true, applied: false };
    const r = await this.orders.applyPaymentUpdate(provider.method, update, "webhook");
    return { received: true, applied: r.ok };
  }
}
