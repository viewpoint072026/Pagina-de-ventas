import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { CurrentUser, type AuthUser } from "../auth/decorators";
import { MenuService } from "../menu/menu.service";
import { AccountService } from "./account.service";
import { AddressDto, LangDto, ProfileDto } from "./dto";

const uuid = new ParseUUIDPipe({ version: "4" });

/**
 * Cuenta del cliente (siempre con sesión): datos, direcciones y platos favoritos. Las reservas y los
 * pedidos de la cuenta viven en sus módulos (/me/reservations y /me/orders).
 */
@Controller("me")
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly menu: MenuService,
  ) {}

  @Patch()
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: ProfileDto) {
    return this.account.updateProfile(user.id, dto);
  }

  @Get("addresses")
  addresses(@CurrentUser() user: AuthUser) {
    return this.account.addresses(user.id);
  }

  @Post("addresses")
  createAddress(@CurrentUser() user: AuthUser, @Body() dto: AddressDto) {
    return this.account.createAddress(user.id, dto);
  }

  @Put("addresses/:id")
  updateAddress(@CurrentUser() user: AuthUser, @Param("id", uuid) id: string, @Body() dto: AddressDto) {
    return this.account.updateAddress(user.id, id, dto);
  }

  @Delete("addresses/:id")
  @HttpCode(204)
  deleteAddress(@CurrentUser() user: AuthUser, @Param("id", uuid) id: string) {
    return this.account.deleteAddress(user.id, id);
  }

  /** Platos favoritos que siguen en la carta, el más reciente primero. */
  @Get("favorites")
  favorites(@CurrentUser() user: AuthUser, @Query() q: LangDto) {
    return this.menu.favorites(user.id, q.lang ?? "es");
  }

  @Get("favorites/slugs")
  favoriteSlugs(@CurrentUser() user: AuthUser) {
    return this.account.favoriteSlugs(user.id);
  }

  @Put("favorites/:slug")
  @HttpCode(204)
  addFavorite(@CurrentUser() user: AuthUser, @Param("slug") slug: string) {
    return this.account.addFavorite(user.id, slug);
  }

  @Delete("favorites/:slug")
  @HttpCode(204)
  removeFavorite(@CurrentUser() user: AuthUser, @Param("slug") slug: string) {
    return this.account.removeFavorite(user.id, slug);
  }
}
