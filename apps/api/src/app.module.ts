import { Controller, Get, Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { CONFIG, loadConfig } from "./config";
import { PrismaModule } from "./prisma/prisma.module";
import { PrismaService } from "./prisma/prisma.service";
import { MailModule } from "./mail/mail.service";
import { AuthModule } from "./auth/auth.module";
import { CatalogModule } from "./catalog/catalog.module";
import { OrdersModule } from "./orders/orders.module";
import { AccountModule } from "./account/account.module";
import { AdminModule } from "./admin/admin.module";
import { SiteModule } from "./site/site.controller";
import { Public } from "./auth/decorators";

@Global()
@Module({ providers: [{ provide: CONFIG, useFactory: loadConfig }], exports: [CONFIG] })
class ConfigModule {}

@Controller("health")
class HealthController {
  constructor(private readonly prisma: PrismaService) {}
  @Public() @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  }
}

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
    CatalogModule,
    OrdersModule,
    AccountModule,
    AdminModule,
    SiteModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
