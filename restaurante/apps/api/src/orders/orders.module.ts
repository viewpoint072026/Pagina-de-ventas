import { Module } from "@nestjs/common";
import { GiftCardsModule } from "../gift-cards/gift-cards.module";
import { OrdersAdminService } from "./orders-admin.service";
import { AdminOrdersController, MyOrdersController, OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { QuotesService } from "./quotes.service";

@Module({
  imports: [GiftCardsModule],
  controllers: [OrdersController, MyOrdersController, AdminOrdersController],
  providers: [QuotesService, OrdersService, OrdersAdminService],
})
export class OrdersModule {}
