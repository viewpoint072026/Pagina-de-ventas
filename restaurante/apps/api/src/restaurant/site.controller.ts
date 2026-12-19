import { Controller, Get, Header, Query } from "@nestjs/common";
import { Public } from "../auth/decorators";
import { SiteQueryDto } from "../admin/dto";
import { RestaurantService } from "./restaurant.service";

/** Datos públicos del restaurante para el sitio: nombre, contacto, tema, módulos y sedes con horario. */
@Public()
@Controller("site")
export class SiteController {
  constructor(private readonly restaurant: RestaurantService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=30, stale-while-revalidate=300")
  site(@Query() q: SiteQueryDto) {
    return this.restaurant.site(q.lang ?? "es");
  }
}
