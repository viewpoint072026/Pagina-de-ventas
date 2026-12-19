import { Module } from "@nestjs/common";
import { RestaurantModule } from "../restaurant/restaurant.module";
import { StorageService } from "../storage/storage.service";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";

@Module({ imports: [RestaurantModule], controllers: [AdminController], providers: [AdminService, StorageService] })
export class AdminModule {}
