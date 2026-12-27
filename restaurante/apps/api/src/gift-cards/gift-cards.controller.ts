import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AdminOnly, CurrentUser, Public, type AuthUser } from "../auth/decorators";
import { BalanceQueryDto, GiftCardIssueDto, GiftCardListDto, GiftCardPurchaseDto, GiftCardRedeemDto, PurchaseQueryDto } from "./dto";
import { GiftCardsService } from "./gift-cards.service";

const uuid = new ParseUUIDPipe({ version: "4" });

/** Tarjetas de regalo: compra en línea y consulta de saldo. */
@Public()
@Controller("gift-cards")
export class GiftCardsController {
  constructor(private readonly cards: GiftCardsService) {}

  @Get("options")
  options() {
    return this.cards.options();
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  purchase(@Body() dto: GiftCardPurchaseDto) {
    return this.cards.purchase(dto);
  }

  @Get("purchases/:id")
  @Header("Cache-Control", "no-store")
  status(@Param("id", uuid) id: string, @Query() q: PurchaseQueryDto) {
    return this.cards.purchaseStatus(id, q.token, q.tx);
  }

  /** Limitada para que no se puedan probar códigos al azar. */
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Get("balance")
  @Header("Cache-Control", "no-store")
  balance(@Query() q: BalanceQueryDto) {
    return this.cards.balance(q.code);
  }
}

@AdminOnly()
@Controller("admin/gift-cards")
export class AdminGiftCardsController {
  constructor(private readonly cards: GiftCardsService) {}

  @Get()
  list(@Query() q: GiftCardListDto) {
    return this.cards.list(q);
  }

  @Post()
  issue(@Body() dto: GiftCardIssueDto, @CurrentUser() user: AuthUser) {
    return this.cards.issue(dto, user.id);
  }

  @Get(":id")
  get(@Param("id", uuid) id: string) {
    return this.cards.get(id);
  }

  @Post(":id/redeem")
  redeem(@Param("id", uuid) id: string, @Body() dto: GiftCardRedeemDto, @CurrentUser() user: AuthUser) {
    return this.cards.redeem(id, dto, user.id);
  }

  @Post(":id/cancel")
  cancel(@Param("id", uuid) id: string, @CurrentUser() user: AuthUser) {
    return this.cards.cancel(id, user.id);
  }

  @Post(":id/resend")
  resend(@Param("id", uuid) id: string) {
    return this.cards.resend(id);
  }
}
