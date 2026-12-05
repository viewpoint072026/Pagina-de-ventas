import { Module } from "@nestjs/common";
import { CONFIG } from "../config";
import { PAYMENT_PROVIDERS, PaymentsService, createProviders } from "../payments/payments.service";
import { WebhooksController } from "../payments/webhooks.controller";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { PricingService } from "./pricing.service";

@Module({
  controllers: [OrdersController, WebhooksController],
  providers: [{ provide: PAYMENT_PROVIDERS, inject: [CONFIG], useFactory: createProviders }, PaymentsService, PricingService, OrdersService],
  exports: [OrdersService, PaymentsService, PricingService],
})
export class OrdersModule {}
