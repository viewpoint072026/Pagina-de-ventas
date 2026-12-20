import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { OrdersModule } from "../orders/orders.module";
import { StorageService } from "../storage/storage.service";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";

@Module({ imports: [OrdersModule, CatalogModule], controllers: [AdminController], providers: [AdminService, StorageService] })
export class AdminModule {}
