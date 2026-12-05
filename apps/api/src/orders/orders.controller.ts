import { Body, Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser, OptionalAuth, Public, type AuthUser } from "../auth/decorators";
import { CreateOrderDto, OrderAccessDto, QuoteDto, SyncPaymentDto } from "./dto";
import { OrdersService } from "./orders.service";
import { PricingService } from "./pricing.service";

@Controller()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly pricing: PricingService,
  ) {}

  /** Recalcula el carrito con precios, stock, cupón y envío del servidor. */
  @Public() @HttpCode(200) @Post("cart/quote")
  quote(@Body() dto: QuoteDto) {
    return this.pricing.quote(dto.items, { couponCode: dto.couponCode, shippingMethod: dto.shippingMethod, city: dto.city });
  }

  @Public() @Get("checkout/options")
  options(@Query("total") total?: string) {
    const n = Number(total);
    return this.orders.checkoutOptions(Number.isFinite(n) && n > 0 ? n : undefined);
  }

  /** Compra con cuenta o como invitado. */
  @Public() @OptionalAuth()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("orders")
  create(@Body() dto: CreateOrderDto, @CurrentUser() user?: AuthUser) {
    return this.orders.create(dto, user?.id);
  }

  /** Consulta de un pedido con el enlace secreto (invitados y página de resultado). */
  @Public() @Get("orders/:number")
  async get(@Param("number") number: string, @Query() q: OrderAccessDto) {
    return this.orders.present(await this.orders.byToken(number, q.token));
  }

  @Public() @HttpCode(200) @Post("orders/:number/sync")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  sync(@Param("number") number: string, @Body() dto: SyncPaymentDto) {
    return this.orders.syncPayment(number, dto.token, dto.transactionId);
  }

  @Public() @HttpCode(200) @Post("orders/:number/retry-payment")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  retry(@Param("number") number: string, @Body() dto: OrderAccessDto) {
    return this.orders.retryPayment(number, dto.token);
  }

  @Get("me/orders")
  mine(@CurrentUser() user: AuthUser) {
    return this.orders.mine(user.id);
  }

  @Get("me/orders/:number")
  mineOne(@CurrentUser() user: AuthUser, @Param("number") number: string) {
    return this.orders.mineOne(user.id, number);
  }
}
