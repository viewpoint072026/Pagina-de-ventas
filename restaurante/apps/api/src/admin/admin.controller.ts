import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UploadedFile, UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { AdminOnly, CurrentUser, type AuthUser } from "../auth/decorators";
import { RestaurantService } from "../restaurant/restaurant.service";
import { StorageService } from "../storage/storage.service";
import { AdminService } from "./admin.service";
import { HoursDto, LocationDto, SettingsDto, SpecialDayDto, UploadQueryDto, UserListDto, UserUpdateDto } from "./dto";

const uuid = new ParseUUIDPipe({ version: "4" });

/**
 * Panel de administración: todas las rutas exigen rol ADMIN.
 * Menú, reservas, pedidos, eventos, reseñas y cupones agregan sus rutas en las tareas 3 a 7.
 */
@AdminOnly()
@Controller("admin")
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly restaurant: RestaurantService,
    private readonly storage: StorageService,
  ) {}

  @Get("summary")
  summary() {
    return this.admin.summary();
  }

  // ------------------------------------------------------------ configuración

  @Get("settings")
  settings() {
    return this.restaurant.settings();
  }

  @Put("settings")
  updateSettings(@Body() dto: SettingsDto) {
    return this.restaurant.updateSettings(dto);
  }

  @Post("uploads")
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  upload(@UploadedFile() file: Express.Multer.File | undefined, @Query() q: UploadQueryDto) {
    if (!file) throw new BadRequestException("Adjunta una imagen en el campo «file»");
    return this.storage.saveImage(file, q.kind ?? "general");
  }

  // ------------------------------------------------------------ sedes y horarios

  @Get("locations")
  locations() {
    return this.restaurant.locations();
  }

  @Post("locations")
  createLocation(@Body() dto: LocationDto) {
    return this.restaurant.createLocation(dto);
  }

  @Get("locations/:id")
  location(@Param("id", uuid) id: string) {
    return this.restaurant.location(id);
  }

  @Patch("locations/:id")
  updateLocation(@Param("id", uuid) id: string, @Body() dto: LocationDto) {
    return this.restaurant.updateLocation(id, dto);
  }

  @Delete("locations/:id")
  @HttpCode(204)
  deleteLocation(@Param("id", uuid) id: string) {
    return this.restaurant.deleteLocation(id);
  }

  @Put("locations/:id/hours")
  setHours(@Param("id", uuid) id: string, @Body() dto: HoursDto) {
    return this.restaurant.setHours(id, dto);
  }

  @Post("locations/:id/special-days")
  specialDay(@Param("id", uuid) id: string, @Body() dto: SpecialDayDto) {
    return this.restaurant.upsertSpecialDay(id, dto);
  }

  @Delete("special-days/:id")
  @HttpCode(204)
  deleteSpecialDay(@Param("id", uuid) id: string) {
    return this.restaurant.deleteSpecialDay(id);
  }

  // ------------------------------------------------------------ usuarios

  @Get("users")
  users(@Query() q: UserListDto) {
    return this.admin.users(q);
  }

  @Patch("users/:id")
  updateUser(@Param("id", uuid) id: string, @Body() dto: UserUpdateDto, @CurrentUser() user: AuthUser) {
    return this.admin.updateUser(id, dto, user.id);
  }
}
