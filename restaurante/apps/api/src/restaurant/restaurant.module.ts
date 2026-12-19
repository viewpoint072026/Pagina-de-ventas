import { Module } from "@nestjs/common";
import { RestaurantService } from "./restaurant.service";
import { SiteController } from "./site.controller";

@Module({ controllers: [SiteController], providers: [RestaurantService], exports: [RestaurantService] })
export class RestaurantModule {}
