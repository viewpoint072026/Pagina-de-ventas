import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { CONFIG, loadConfig } from "./config";
import { PrismaModule } from "./prisma/prisma.module";
import { HealthController } from "./health/health.controller";
import { AuthModule } from "./auth/auth.module";
import { MailModule } from "./mail/mail.service";
import { RestaurantModule } from "./restaurant/restaurant.module";
import { AccountModule } from "./account/account.module";
import { AdminModule } from "./admin/admin.module";
import { ContentModule } from "./content/content.module";
import { ReservationsModule } from "./reservations/reservations.module";
import { MenuModule } from "./menu/menu.module";
import { PaymentsModule } from "./payments/payments.module";
import { EventsModule } from "./events/events.module";
import { GiftCardsModule } from "./gift-cards/gift-cards.module";
import { OrdersModule } from "./orders/orders.module";

@Global()
@Module({ providers: [{ provide: CONFIG, useFactory: loadConfig }], exports: [CONFIG] })
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    ThrottlerModule.forRoot({
      throttlers: [{ name: "default", ttl: 60_000, limit: 300 }],
      skipIf: () => process.env.NODE_ENV === "test",
    }),
    PrismaModule,
    MailModule,
    AuthModule,
    AccountModule,
    RestaurantModule,
    AdminModule,
    ContentModule,
    ReservationsModule,
    MenuModule,
    PaymentsModule,
    EventsModule,
    GiftCardsModule,
    OrdersModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
