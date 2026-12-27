import { Global, Module } from "@nestjs/common";
import { CONFIG, type AppConfig } from "../config";
import { createProviders, PAYMENT_PROVIDERS, PaymentsService } from "./payments.service";
import { WebhooksController } from "./webhooks.controller";

/** Pasarelas compartidas: eventos y tarjetas de regalo (tarea 6) y pedidos (tarea 5). */
@Global()
@Module({
  controllers: [WebhooksController],
  providers: [{ provide: PAYMENT_PROVIDERS, inject: [CONFIG], useFactory: (cfg: AppConfig) => createProviders(cfg) }, PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
