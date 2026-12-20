import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { AdminOnly, Public } from "../auth/decorators";
import { CategoryDto, CategoryOrderDto, DishDto, DishListDto, DishStatusDto, MenuQueryDto, TastingMenuDto } from "./dto";
import { MenuService } from "./menu.service";

const uuid = new ParseUUIDPipe({ version: "4" });

/** Carta pública: la usan la página del menú, la ficha de cada plato y el menú QR de las mesas. */
@Public()
@Controller("menu")
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=30, stale-while-revalidate=300")
  carta(@Query() q: MenuQueryDto) {
    return this.menu.menu(q.lang ?? "es");
  }

  @Get("slugs")
  @Header("Cache-Control", "public, max-age=60, stale-while-revalidate=600")
  slugs() {
    return this.menu.slugs();
  }

  @Get("dishes/:slug")
  @Header("Cache-Control", "public, max-age=30, stale-while-revalidate=300")
  dish(@Param("slug") slug: string, @Query() q: MenuQueryDto) {
    return this.menu.dish(slug, q.lang ?? "es");
  }
}

/** Administración del menú en el panel: categorías, platos con modificadores y sedes, y degustación. */
@AdminOnly()
@Controller("admin/menu")
export class MenuAdminController {
  constructor(private readonly menu: MenuService) {}

  @Get("categories")
  categories() {
    return this.menu.categories();
  }

  @Post("categories")
  createCategory(@Body() dto: CategoryDto) {
    return this.menu.createCategory(dto);
  }

  @Put("categories/order")
  reorder(@Body() dto: CategoryOrderDto) {
    return this.menu.reorderCategories(dto.ids);
  }

  @Patch("categories/:id")
  updateCategory(@Param("id", uuid) id: string, @Body() dto: CategoryDto) {
    return this.menu.updateCategory(id, dto);
  }

  @Delete("categories/:id")
  @HttpCode(204)
  deleteCategory(@Param("id", uuid) id: string) {
    return this.menu.deleteCategory(id);
  }

  @Get("dishes")
  dishes(@Query() q: DishListDto) {
    return this.menu.dishes(q);
  }

  @Post("dishes")
  createDish(@Body() dto: DishDto) {
    return this.menu.createDish(dto);
  }

  @Get("dishes/:id")
  dish(@Param("id", uuid) id: string) {
    return this.menu.adminDish(id);
  }

  @Put("dishes/:id")
  updateDish(@Param("id", uuid) id: string, @Body() dto: DishDto) {
    return this.menu.updateDish(id, dto);
  }

  @Patch("dishes/:id/status")
  status(@Param("id", uuid) id: string, @Body() dto: DishStatusDto) {
    return this.menu.setDishStatus(id, dto);
  }

  @Delete("dishes/:id")
  @HttpCode(204)
  deleteDish(@Param("id", uuid) id: string) {
    return this.menu.deleteDish(id);
  }

  @Get("tasting")
  tasting() {
    return this.menu.tastingMenus();
  }

  @Post("tasting")
  createTasting(@Body() dto: TastingMenuDto) {
    return this.menu.createTasting(dto);
  }

  @Put("tasting/:id")
  updateTasting(@Param("id", uuid) id: string, @Body() dto: TastingMenuDto) {
    return this.menu.updateTasting(id, dto);
  }

  @Delete("tasting/:id")
  @HttpCode(204)
  deleteTasting(@Param("id", uuid) id: string) {
    return this.menu.deleteTasting(id);
  }
}
