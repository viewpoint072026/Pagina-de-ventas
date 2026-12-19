import { Module } from "@nestjs/common";
import { CONFIG, type AppConfig } from "../config";
import { OriginGuard } from "../auth/guards";
import { ContentAdminController } from "./content-admin.controller";
import { ContentController } from "./content.controller";
import { ContentService } from "./content.service";

@Module({
  controllers: [ContentController, ContentAdminController],
  providers: [ContentService, OriginGuard, { provide: "WEB_ORIGINS", inject: [CONFIG], useFactory: (cfg: AppConfig) => cfg.webOrigins }],
})
export class ContentModule {}
