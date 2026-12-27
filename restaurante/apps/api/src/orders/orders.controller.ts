import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AdminOnly, CurrentUser, OptionalAuth, Public, type AuthUser } from "../auth/decorators";
import { BoardQueryDto, CouponDto, CreateOrderDto, DeliveryZoneDto, LangDto, OrderAccessDto, OrderListDto, OrderStatusDto, PayOrderDto, QuoteDto, SlotsQueryDto } from "./dto";
import { OrdersAdminService } from "./orders-admin.service";
import { OrdersService } from "./orders.service";
import { QuotesService } from "./quotes.service";

const uuid = new ParseUUIDPipe({ version: "4" });

/** Pedidos desde el sitio: opciones, cotización, compra y seguimiento con el enlace privado. */
@Public()
@Controller("orders")
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly quotes: QuotesService,
  ) {}

  @Get("options")
  options() {
    return this.quotes.options();
  }

  @Get("slots")
  @Header("Cache-Control", "no-store")
  slots(@Query() q: SlotsQueryDto) {
    return this.quotes.slots(q);
  }

  @Post("quote")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 90 } })
  quote(@Body() dto: QuoteDto) {
    return this.quotes.quote(dto);
  }

  /** Con sesión, el pedido queda en «Mis pedidos» de la cuenta. */
  @Post()
  @OptionalAuth()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  create(@Body() dto: CreateOrderDto, @CurrentUser() user?: AuthUser) {
    return this.orders.create(dto, user?.id);
  }

  @Get(":number")
  @Header("Cache-Control", "no-store")
  track(@Param("number") number: string, @Query() q: OrderAccessDto) {
    return this.orders.track(number, q.token, q.lang ?? "es", q.tx);
  }

  @Post(":number/pay")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  pay(@Param("number") number: string, @Query() q: OrderAccessDto, @Body() dto: PayOrderDto) {
    return this.orders.pay(number, q.token, dto.method);
  }

  @Post(":number/cancel")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  cancel(@Param("number") number: string, @Query() q: OrderAccessDto) {
    return this.orders.cancelByGuest(number, q.token, q.lang ?? "es");
  }
}

@Controller("me/orders")
export class MyOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  mine(@CurrentUser() user: AuthUser, @Query() q: LangDto) {
    return this.orders.mine(user.id, q.lang ?? "es");
  }

  /** «Volver a pedir»: el carrito de ese pedido con la carta y los precios de hoy. No crea nada. */
  @Get(":number/reorder")
  reorder(@CurrentUser() user: AuthUser, @Param("number") number: string, @Query() q: LangDto) {
    return this.orders.reorder(user.id, number, q.lang ?? "es");
  }
}

@AdminOnly()
@Controller("admin")
export class AdminOrdersController {
  constructor(private readonly admin: OrdersAdminService) {}

  @Get("orders/board")
  board(@Query() q: BoardQueryDto) {
    return this.admin.board(q.location);
  }

  @Get("orders")
  list(@Query() q: OrderListDto) {
    return this.admin.list(q);
  }

  @Get("orders/:id")
  get(@Param("id", uuid) id: string) {
    return this.admin.get(id);
  }

  @Patch("orders/:id/status")
  setStatus(@Param("id", uuid) id: string, @Body() dto: OrderStatusDto, @CurrentUser() user: AuthUser) {
    return this.admin.setStatus(id, dto, user.id);
  }

  @Post("locations/:id/delivery-zones")
  createZone(@Param("id", uuid) id: string, @Body() dto: DeliveryZoneDto) {
    return this.admin.createZone(id, dto);
  }

  @Put("delivery-zones/:id")
  updateZone(@Param("id", uuid) id: string, @Body() dto: DeliveryZoneDto) {
    return this.admin.updateZone(id, dto);
  }

  @Delete("delivery-zones/:id")
  @HttpCode(204)
  deleteZone(@Param("id", uuid) id: string) {
    return this.admin.deleteZone(id);
  }

  @Get("coupons")
  coupons() {
    return this.admin.coupons();
  }

  @Post("coupons")
  createCoupon(@Body() dto: CouponDto) {
    return this.admin.saveCoupon(null, dto);
  }

  @Put("coupons/:id")
  updateCoupon(@Param("id", uuid) id: string, @Body() dto: CouponDto) {
    return this.admin.saveCoupon(id, dto);
  }

  @Delete("coupons/:id")
  @HttpCode(204)
  deleteCoupon(@Param("id", uuid) id: string) {
    return this.admin.deleteCoupon(id);
  }
}
