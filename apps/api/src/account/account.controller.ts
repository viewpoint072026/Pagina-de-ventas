import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put } from "@nestjs/common";
import { CurrentUser, type AuthUser } from "../auth/decorators";
import { AccountService } from "./account.service";
import { AddressDto, FavoriteDto, MergeFavoritesDto, UpdateProfileDto } from "./dto";

@Controller("me")
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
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
  updateAddress(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: AddressDto) {
    return this.account.updateAddress(user.id, id, dto);
  }

  @HttpCode(204) @Delete("addresses/:id")
  deleteAddress(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.account.deleteAddress(user.id, id);
  }

  @Get("favorites")
  favorites(@CurrentUser() user: AuthUser) {
    return this.account.favorites(user.id);
  }

  @Get("favorites/ids")
  favoriteIds(@CurrentUser() user: AuthUser) {
    return this.account.favoriteIds(user.id);
  }

  @HttpCode(200) @Post("favorites")
  addFavorite(@CurrentUser() user: AuthUser, @Body() dto: FavoriteDto) {
    return this.account.addFavorites(user.id, [dto.productId]);
  }

  /** Une los favoritos guardados como invitado al iniciar sesión. */
  @HttpCode(200) @Post("favorites/merge")
  merge(@CurrentUser() user: AuthUser, @Body() dto: MergeFavoritesDto) {
    return this.account.addFavorites(user.id, dto.productIds);
  }

  @Delete("favorites/:productId")
  removeFavorite(@CurrentUser() user: AuthUser, @Param("productId", ParseUUIDPipe) productId: string) {
    return this.account.removeFavorite(user.id, productId);
  }
}
