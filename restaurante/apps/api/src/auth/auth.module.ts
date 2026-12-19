import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { CONFIG, type AppConfig } from "../config";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AuthGuard, OriginGuard, RolesGuard } from "./guards";

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [CONFIG],
      useFactory: (cfg: AppConfig) => ({
        secret: cfg.accessSecret,
        signOptions: { expiresIn: cfg.accessTtl as never, issuer: "restaurante", audience: "restaurante-web" },
        verifyOptions: { issuer: "restaurante", audience: "restaurante-web", algorithms: ["HS256"] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    OriginGuard,
    { provide: "WEB_ORIGINS", inject: [CONFIG], useFactory: (cfg: AppConfig) => cfg.webOrigins },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
