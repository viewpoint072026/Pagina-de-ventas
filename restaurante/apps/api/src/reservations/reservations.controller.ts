import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AdminOnly, CurrentUser, OptionalAuth, Public, type AuthUser } from "../auth/decorators";
import {
  AdminDayQueryDto, AdminMonthQueryDto, AdminReservationDto, AdminReservationUpdateDto, AdminSearchDto, AdminWaitlistDto, AdminWaitlistUpdateDto, AreaDto, AvailabilityQueryDto,
  ChangeReservationDto, CreateReservationDto, LangDto, ManageDto, MyChangeDto, WaitlistDto,
} from "./dto";
import { ReservationsService } from "./reservations.service";

const uuid = new ParseUUIDPipe({ version: "4" });

/** Reservas desde el sitio: formulario por pasos, enlace para cambiar o cancelar y lista de espera. */
@Public()
@Controller("reservations")
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Get("options")
  options(@Query() q: LangDto) {
    return this.reservations.options(q.lang ?? "es");
  }

  @Get("availability")
  availability(@Query() q: AvailabilityQueryDto) {
    return this.reservations.availability(q);
  }

  /** Con sesión, la reserva queda en «Mis reservas» de la cuenta. */
  @Post()
  @OptionalAuth()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  create(@Body() dto: CreateReservationDto, @CurrentUser() user?: AuthUser) {
    return this.reservations.create(dto, user?.id);
  }

  @Post("waitlist")
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  waitlist(@Body() dto: WaitlistDto) {
    return this.reservations.joinWaitlist(dto);
  }

  // POST para que el token no quede en registros de acceso como parte de la URL.
  @Post("manage")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  manage(@Body() dto: ManageDto) {
    return this.reservations.manage(dto);
  }

  @Patch("manage")
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  change(@Body() dto: ChangeReservationDto) {
    return this.reservations.change(dto);
  }

  @Post("manage/cancel")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  cancel(@Body() dto: ManageDto) {
    return this.reservations.cancel(dto);
  }
}

/** Reservas del cliente con sesión. */
@Controller("me/reservations")
export class MyReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Get()
  mine(@CurrentUser() user: AuthUser, @Query() q: LangDto) {
    return this.reservations.mine(user.id, q.lang ?? "es");
  }

  @Patch(":code")
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  change(@CurrentUser() user: AuthUser, @Param("code") code: string, @Body() dto: MyChangeDto) {
    return this.reservations.changeMine(user.id, code, dto);
  }

  @Post(":code/cancel")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  cancel(@CurrentUser() user: AuthUser, @Param("code") code: string, @Query() q: LangDto) {
    return this.reservations.cancelMine(user.id, code, q.lang ?? "es");
  }
}

/** Panel: calendario, reservas del día, lista de espera y zonas del salón. */
@AdminOnly()
@Controller("admin")
export class AdminReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Get("reservations/day")
  day(@Query() q: AdminDayQueryDto) {
    return this.reservations.adminDay(q.location, q.date);
  }

  @Get("reservations/month")
  month(@Query() q: AdminMonthQueryDto) {
    return this.reservations.adminMonth(q.location, q.month);
  }

  @Get("reservations/search")
  search(@Query() q: AdminSearchDto) {
    return this.reservations.adminSearch(q.q);
  }

  @Post("reservations")
  create(@Body() dto: AdminReservationDto) {
    return this.reservations.adminCreate(dto);
  }

  @Patch("reservations/:id")
  update(@Param("id", uuid) id: string, @Body() dto: AdminReservationUpdateDto) {
    return this.reservations.adminUpdate(id, dto);
  }

  @Post("waitlist")
  addWaitlist(@Body() dto: AdminWaitlistDto) {
    return this.reservations.adminAddWaitlist(dto);
  }

  @Patch("waitlist/:id")
  updateWaitlist(@Param("id", uuid) id: string, @Body() dto: AdminWaitlistUpdateDto) {
    return this.reservations.adminUpdateWaitlist(id, dto.status);
  }

  @Post("locations/:id/areas")
  createArea(@Param("id", uuid) id: string, @Body() dto: AreaDto) {
    return this.reservations.createArea(id, dto);
  }

  @Patch("areas/:id")
  updateArea(@Param("id", uuid) id: string, @Body() dto: AreaDto) {
    return this.reservations.updateArea(id, dto);
  }

  @Delete("areas/:id")
  @HttpCode(204)
  deleteArea(@Param("id", uuid) id: string) {
    return this.reservations.deleteArea(id);
  }
}
