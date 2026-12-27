import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Prisma, type Location, type Order, type OrderItem, type OrderStatus, type PaymentMethod } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { readableCode, sha256, signedToken, verifySignedToken } from "../common/crypto";
import { formatCop } from "../common/money";
import { GiftCardsService } from "../gift-cards/gift-cards.service";
import { MailService } from "../mail/mail.service";
import type { OrderMail } from "../mail/order-templates";
import { PAYMENT_LABEL, PaymentsService } from "../payments/payments.service";
import type { Charge, PaymentAction, PaymentUpdate } from "../payments/providers/provider";
import { PrismaService } from "../prisma/prisma.service";
import { tr, type Lang } from "../restaurant/restaurant.service";
import { bogotaDate, formatWhen } from "../restaurant/time";
import type { CreateOrderDto } from "./dto";
import { matchOptions, type PickedModifier } from "./pricing";
import { m, QuotesService } from "./quotes.service";
import { PICKUP_MINUTES } from "./schedule";

type Tx = Prisma.TransactionClient;
export type OrderFull = Order & { location: Location; items: OrderItem[] };
export const orderInclude = { location: true, items: true } as const;

/** Prefijo de las referencias de pago de pedidos. */
export const ORDER_REF = "PD-";
/** Pedidos en la cocina o en camino. */
export const ACTIVE: OrderStatus[] = ["RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY"];

const due = (o: Pick<Order, "total" | "giftCardAmount">) => o.total - o.giftCardAmount;
const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/**
 * Ciclo de vida de un pedido.
 *
 * - Contra entrega (o cubierto por una tarjeta de regalo): entra RECEIVED de una vez.
 * - En línea: queda PENDING_PAYMENT hasta que la pasarela confirme; si no, se cancela al vencer `holdUntil`.
 * - El cupón y el saldo de la tarjeta de regalo se descuentan al crear el pedido y se devuelven una sola
 *   vez al cancelarlo. Todos los cambios de estado son condicionales (updateMany con el estado esperado),
 *   así que un pago y un vencimiento simultáneos no se pisan.
 */
@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("Orders");
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: QuotesService,
    private readonly payments: PaymentsService,
    private readonly giftCards: GiftCardsService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  onModuleInit() {
    this.payments.registerTarget({ prefix: ORDER_REF, apply: (method, u, s) => this.applyPaymentUpdate(method, u, s) });
    if (this.cfg.env !== "test") {
      this.timer = setInterval(() => void this.expireUnpaid().catch((e) => this.logger.error((e as Error).message)), 60_000);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ------------------------------------------------------------ crear

  async create(dto: CreateOrderDto, userId?: string) {
    const lang = dto.locale ?? "es";
    const repeated = await this.prisma.order.findUnique({ where: { idempotencyKey: dto.idempotencyKey } });
    if (repeated) return this.created(repeated, { type: "none" });

    const q = await this.quotes.compute(dto);
    if (q.problems.length) throw new ConflictException(q.problems[0].message);
    if (q.zone) this.quotes.assertNeighborhood(q.zone, dto, lang);
    if (q.total !== dto.expectedTotal) throw new ConflictException(m(lang, "Los precios cambiaron mientras pedías. Revisa el nuevo total y confirma otra vez.", "Prices changed while you were ordering. Check the new total and confirm again."));

    let method: PaymentMethod | null = null;
    if (q.due > 0) {
      const option = this.quotes.methods(q.due).find((x) => x.method === dto.method);
      if (!option) throw new BadRequestException(m(lang, "Elige cómo quieres pagar", "Choose how you want to pay"));
      if (!option.available) throw new BadRequestException(m(lang, `Contra entrega está disponible hasta ${formatCop(option.maxTotal ?? 0)}`, `Cash on delivery is available up to ${formatCop(option.maxTotal ?? 0)}`));
      method = option.method;
    }
    const online = method !== null && method !== "COD";
    const now = new Date();

    const place = () =>
      this.prisma.$transaction(async (tx) => {
        const number = `CL-${bogotaDate(now).slice(2).replace(/-/g, "")}-${readableCode(4)}`;
        if (q.coupon) await this.takeCoupon(tx, q.coupon.id, q.coupon.firstOrderOnly, dto, lang);
        if (q.giftCard) await this.giftCards.redeemIn(tx, { code: q.giftCard.code }, q.giftCard.amount, `Pedido ${number}`);
        return tx.order.create({
          data: {
            number,
            accessTokenHash: sha256(this.token(number)),
            type: q.type,
            locationId: q.location.id,
            userId: userId ?? null,
            name: dto.name,
            email: dto.email,
            phone: dto.phone,
            ...(q.type === "DELIVERY" && { line1: dto.line1, line2: dto.line2 ?? null, neighborhood: dto.neighborhood, city: q.location.city, deliveryZoneId: q.zone!.id }),
            notes: dto.notes ?? null,
            scheduledFor: q.scheduledFor,
            estimatedAt: q.scheduledFor ?? new Date(now.getTime() + q.leadMinutes * 60_000),
            subtotal: q.subtotal,
            deliveryFee: q.deliveryFee,
            discount: q.discount,
            tip: q.tip,
            total: q.total,
            couponCode: q.coupon?.code ?? null,
            giftCardCode: q.giftCard?.code ?? null,
            giftCardAmount: q.giftCard?.amount ?? 0,
            status: online ? "PENDING_PAYMENT" : "RECEIVED",
            paymentMethod: method,
            paymentStatus: q.due === 0 ? "APPROVED" : "PENDING",
            paidAt: q.due === 0 ? now : null,
            paymentReference: `${ORDER_REF}${readableCode(16)}`,
            holdUntil: online ? this.hold(now) : null,
            idempotencyKey: dto.idempotencyKey,
            locale: lang,
            items: {
              create: q.lines.map((l) => ({
                dishId: l.dishId, dishSlug: l.slug, name: l.name, nameEn: l.nameEn, image: l.image, modifiers: l.modifiers, notes: l.notes, unitPrice: l.unitPrice, quantity: l.quantity, total: l.total,
              })),
            },
            events: { create: { type: "status", status: online ? "PENDING_PAYMENT" : "RECEIVED", message: online ? "Pedido creado, esperando el pago" : "Pedido recibido" } },
          },
          include: orderInclude,
        });
      });

    let order: OrderFull | undefined;
    for (let attempt = 0; !order; attempt++) {
      try {
        order = await place();
      } catch (e) {
        if (!isUniqueError(e) || attempt >= 3) throw e;
        // El mismo envío llegó dos veces a la vez, o el número salió repetido (se intenta con otro).
        const twin = await this.prisma.order.findUnique({ where: { idempotencyKey: dto.idempotencyKey } });
        if (twin) return this.created(twin, { type: "none" });
      }
    }

    if (!online) {
      void this.announce(order);
      return this.created(order, { type: "none" });
    }
    try {
      return this.created(order, await this.checkout(order));
    } catch (e) {
      this.logger.error(`No se pudo iniciar el pago de ${order.number}: ${(e as Error).message}`);
      await this.cancel(order, ["PENDING_PAYMENT"], { message: "La pasarela no respondió al iniciar el pago" });
      throw new BadGatewayException(m(lang, "La pasarela de pago no respondió. Inténtalo de nuevo o elige otro medio de pago.", "The payment gateway didn't respond. Try again or choose another payment method."));
    }
  }

  private created(o: Order, action: PaymentAction) {
    return { number: o.number, token: this.token(o.number), status: o.status, action };
  }

  private hold = (now: Date) => new Date(now.getTime() + this.payments.holdMinutes() * 60_000);

  private async takeCoupon(tx: Tx, id: string, firstOrderOnly: boolean, dto: CreateOrderDto, lang: Lang) {
    if (firstOrderOnly) {
      // Candado por cupón: dos pedidos simultáneos del mismo cliente no cuentan ambos como el primero.
      await tx.$queryRaw`SELECT 1 AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${`cupon:${id}`}))) AS l`;
      const before = await tx.order.count({
        where: { status: { notIn: ["CANCELLED", "REFUNDED"] }, OR: [{ email: dto.email }, { phone: { endsWith: dto.phone.slice(-10) } }] },
      });
      if (before) throw new ConflictException(m(lang, "Ese cupón es solo para el primer pedido", "That code is for first orders only"));
    }
    const { count } = await tx.coupon.updateMany({
      where: { id, active: true, OR: [{ maxUses: null }, { usedCount: { lt: this.prisma.coupon.fields.maxUses } }] },
      data: { usedCount: { increment: 1 } },
    });
    if (!count) throw new ConflictException(m(lang, "El cupón ya se agotó", "This code has run out"));
  }

  // ------------------------------------------------------------ pago en línea

  /** Cada reintento lleva su referencia: las pasarelas no aceptan repetir la de una transacción terminada. */
  private reference = (o: Pick<Order, "paymentReference" | "paymentAttempts">) => (o.paymentAttempts > 1 ? `${o.paymentReference}-${o.paymentAttempts}` : o.paymentReference);

  private charge(o: Order, restaurant: string): Charge {
    return {
      reference: this.reference(o),
      amount: due(o),
      description: `${restaurant} · Pedido ${o.number}`,
      email: o.email,
      fullName: o.name,
      phone: o.phone,
      expiresAt: o.holdUntil,
      providerTransactionId: o.providerTransactionId,
    };
  }

  private async checkout(o: Order): Promise<PaymentAction> {
    const settings = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { name: true } });
    const name = settings?.name ?? this.cfg.restaurantName;
    return this.payments.get(o.paymentMethod!)!.createCheckout(this.charge(o, name), this.payments.context(this.trackPath(o), o.paymentMethod!, name));
  }

  /** Reintenta el pago o cambia de medio (también a contra entrega) mientras el pedido sigue sin pagar. */
  async pay(number: string, token: string, method: PaymentMethod) {
    const o = await this.byToken(number, token);
    const lang = o.locale === "en" ? "en" : "es";
    if (o.status !== "PENDING_PAYMENT") throw new ConflictException(m(lang, "Este pedido ya no está pendiente de pago", "This order is no longer awaiting payment"));
    const option = this.quotes.methods(due(o)).find((x) => x.method === method);
    if (!option?.available) throw new BadRequestException(m(lang, "Ese medio de pago no está disponible", "That payment method isn't available"));
    const now = new Date();
    const cod = method === "COD";
    const { count } = await this.prisma.order.updateMany({
      where: { id: o.id, status: "PENDING_PAYMENT", paymentAttempts: o.paymentAttempts },
      data: cod
        ? { paymentMethod: "COD", paymentStatus: "PENDING", status: "RECEIVED", holdUntil: null, estimatedAt: await this.promise(o, now) }
        : { paymentMethod: method, paymentStatus: "PENDING", paymentAttempts: { increment: 1 }, holdUntil: this.hold(now), providerTransactionId: null },
    });
    if (!count) throw new ConflictException(m(lang, "El pedido cambió mientras tanto. Recarga la página.", "The order changed in the meantime. Reload the page."));
    await this.log(o.id, { type: "payment", status: cod ? "RECEIVED" : undefined, message: cod ? "El cliente cambió a contra entrega" : `Nuevo intento de pago con ${PAYMENT_LABEL[method]}` });
    const updated = await this.prisma.order.findUniqueOrThrow({ where: { id: o.id }, include: orderInclude });
    if (cod) {
      void this.announce(updated);
      return this.created(updated, { type: "none" });
    }
    try {
      return this.created(updated, await this.checkout(updated));
    } catch (e) {
      this.logger.error(`No se pudo reintentar el pago de ${o.number}: ${(e as Error).message}`);
      throw new BadGatewayException(m(lang, "La pasarela de pago no respondió. Inténtalo de nuevo o elige otro medio de pago.", "The payment gateway didn't respond. Try again or choose another payment method."));
    }
  }

  /** Hora prometida cuando el pedido entra a la cocina: el tiempo corre desde el pago, no desde que se armó. */
  private async promise(o: Order, now: Date) {
    if (o.scheduledFor) return o.scheduledFor;
    const zone = o.deliveryZoneId ? await this.prisma.deliveryZone.findUnique({ where: { id: o.deliveryZoneId } }) : null;
    return new Date(now.getTime() + (o.type === "DELIVERY" ? (zone?.etaMinutes ?? 45) : PICKUP_MINUTES) * 60_000);
  }

  async applyPaymentUpdate(method: PaymentMethod, u: PaymentUpdate, source: "webhook" | "return") {
    const [, base, attempt] = /^(PD-[A-Z0-9]+)(?:-(\d+))?$/.exec(u.reference) ?? [];
    const o = base ? await this.prisma.order.findUnique({ where: { paymentReference: base }, include: orderInclude }) : null;
    if (!o) {
      this.logger.warn(`Notificación de ${method} para un pedido desconocido: ${u.reference}`);
      return { ok: false };
    }
    if (u.amount !== undefined && u.amount !== due(o)) {
      this.logger.error(`Monto distinto en ${o.number} (${source}): ${u.amount} vs ${due(o)}`);
      return { ok: false };
    }
    const current = Number(attempt ?? 1) === o.paymentAttempts;

    if (u.status === "APPROVED") {
      const paid = { paymentMethod: method, paymentStatus: "APPROVED" as const, paidAt: new Date(), providerTransactionId: u.transactionId ?? o.providerTransactionId, holdUntil: null };
      const entered = await this.prisma.order.updateMany({ where: { id: o.id, status: "PENDING_PAYMENT" }, data: { ...paid, status: "RECEIVED", estimatedAt: await this.promise(o, new Date()) } });
      if (entered.count) {
        await this.log(o.id, { type: "payment", status: "RECEIVED", message: `Pago aprobado (${PAYMENT_LABEL[method]})` });
        void this.announce(await this.prisma.order.findUniqueOrThrow({ where: { id: o.id }, include: orderInclude }));
        return { ok: true };
      }
      // Ya no esperaba pago: o cambió a contra entrega (queda pagado) o venció (el panel decide: reactivar o reembolsar).
      const late = await this.prisma.order.updateMany({ where: { id: o.id, paymentStatus: { notIn: ["APPROVED", "REFUNDED"] } }, data: paid });
      if (late.count) {
        await this.log(o.id, { type: "payment", message: o.status === "CANCELLED" ? "El pago llegó después de cancelarse: reactívalo o reembólsalo" : `Pago aprobado (${PAYMENT_LABEL[method]})` });
        if (o.status === "CANCELLED") this.logger.warn(`Pago aprobado de un pedido cancelado: ${o.number}`);
      } else if (u.transactionId && u.transactionId !== o.providerTransactionId) {
        this.logger.warn(`Pago repetido en ${o.number}: transacción ${u.transactionId}`);
        const seen = await this.prisma.orderEvent.count({ where: { orderId: o.id, type: "duplicate", data: { equals: { transactionId: u.transactionId } } } });
        if (!seen) await this.log(o.id, { type: "duplicate", message: `Pago repetido con ${PAYMENT_LABEL[method]} (transacción ${u.transactionId}): reembólsalo en la pasarela`, data: { transactionId: u.transactionId } });
      }
      return { ok: true };
    }

    // Wompi informa como VOIDED la anulación de un pago ya aprobado.
    if (u.status === "REFUNDED" || (u.status === "VOIDED" && o.paymentStatus === "APPROVED")) {
      // El reembolso de un pago repetido no toca el pedido.
      if (o.paymentStatus === "APPROVED" && (!u.transactionId || u.transactionId === o.providerTransactionId)) await this.markRefunded(o, "La pasarela informó el reembolso");
      return { ok: true };
    }

    // Pendiente o rechazado: solo interesa del último intento de un pedido que sigue sin pagar.
    if (current && o.status === "PENDING_PAYMENT") {
      const fresh = Boolean(u.transactionId && u.transactionId !== o.providerTransactionId);
      if (fresh || u.status !== o.paymentStatus) {
        await this.prisma.order.updateMany({
          where: { id: o.id, status: "PENDING_PAYMENT", paymentAttempts: o.paymentAttempts },
          // Un pago en proceso (PSE, efectivo) renueva una vez el tiempo de espera.
          data: { paymentStatus: u.status, providerTransactionId: u.transactionId ?? o.providerTransactionId, ...(fresh && { holdUntil: this.hold(new Date()) }) },
        });
      }
    }
    return { ok: true };
  }

  /** Cancela los pedidos en línea que no se pagaron a tiempo (se revisa cada minuto). */
  async expireUnpaid(now = new Date()) {
    const rows = await this.prisma.order.findMany({ where: { status: "PENDING_PAYMENT", holdUntil: { lt: now } }, take: 50, include: orderInclude });
    let n = 0;
    for (const o of rows) {
      await this.refreshPayment(o);
      if (await this.cancel(o, ["PENDING_PAYMENT"], { message: "Venció el tiempo para pagar", expiredBefore: now })) n++;
    }
    return n;
  }

  /** Pregunta a la pasarela por la última transacción (por si la notificación no llegó). */
  private async refreshPayment(o: Order, tx?: string) {
    if (!o.paymentMethod || o.paymentMethod === "COD") return;
    const provider = this.payments.get(o.paymentMethod);
    const update = await provider?.fetchStatus?.(this.charge(o, ""), tx).catch(() => null);
    if (update) await this.applyPaymentUpdate(o.paymentMethod, update, "return");
  }

  // ------------------------------------------------------------ cancelar y reembolsar

  /**
   * Pasa el pedido a CANCELLED si sigue en uno de los estados `from`, y devuelve el cupón y la tarjeta de
   * regalo. Responde false si otro proceso ya lo movió.
   */
  async cancel(o: Order, from: OrderStatus[], opts: { message: string; reason?: string | null; actorId?: string; expiredBefore?: Date }) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({ where: { id: o.id, status: { in: from }, ...(opts.expiredBefore && { holdUntil: { lt: opts.expiredBefore } }) }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: opts.reason ?? null, holdUntil: null } });
      if (!count) return false;
      await this.release(tx, o, opts.actorId);
      await tx.orderEvent.create({ data: { orderId: o.id, type: "status", status: "CANCELLED", message: opts.reason ? `${opts.message}: ${opts.reason}` : opts.message, actorId: opts.actorId } });
      return true;
    });
  }

  private async release(tx: Tx, o: Order, actorId?: string) {
    if (o.couponCode) await tx.coupon.updateMany({ where: { code: o.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
    if (o.giftCardCode && o.giftCardAmount) await this.giftCards.restoreIn(tx, o.giftCardCode, o.giftCardAmount, `Pedido ${o.number} cancelado`, actorId);
  }

  /** El dinero ya se devolvió (en la pasarela o en caja). Si el pedido seguía activo, también se cancela. */
  async markRefunded(o: Order, message: string, actorId?: string) {
    await this.cancel(o, ACTIVE, { message, actorId });
    const { count } = await this.prisma.order.updateMany({ where: { id: o.id, paymentStatus: "APPROVED" }, data: { status: "REFUNDED", paymentStatus: "REFUNDED" } });
    if (count) await this.log(o.id, { type: "status", status: "REFUNDED", message, actorId });
  }

  /** Un pedido cancelado cuyo pago llegó tarde vuelve a la cocina, con su cupón y su tarjeta de regalo. */
  async reactivate(o: Order, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: o.id, status: "CANCELLED", paymentStatus: "APPROVED" },
        data: { status: "RECEIVED", cancelledAt: null, cancelReason: null, estimatedAt: await this.promise({ ...o, scheduledFor: o.scheduledFor && o.scheduledFor > new Date() ? o.scheduledFor : null }, new Date()) },
      });
      if (!count) throw new ConflictException("Solo se reactiva un pedido cancelado que ya está pagado");
      if (o.couponCode) await tx.coupon.updateMany({ where: { code: o.couponCode }, data: { usedCount: { increment: 1 } } });
      if (o.giftCardCode && o.giftCardAmount) await this.giftCards.redeemIn(tx, { code: o.giftCardCode }, o.giftCardAmount, `Pedido ${o.number} reactivado`, actorId);
      await tx.orderEvent.create({ data: { orderId: o.id, type: "status", status: "RECEIVED", message: "Pedido reactivado", actorId } });
    });
    void this.announce(await this.prisma.order.findUniqueOrThrow({ where: { id: o.id }, include: orderInclude }));
  }

  log(orderId: string, data: { type: string; status?: OrderStatus; message: string; actorId?: string; data?: Prisma.InputJsonValue }) {
    return this.prisma.orderEvent.create({ data: { orderId, ...data } });
  }

  // ------------------------------------------------------------ seguimiento

  private token(number: string) {
    return signedToken(this.cfg.accessSecret, "order", number);
  }

  trackPath(o: Pick<Order, "number" | "locale">) {
    return `${o.locale === "en" ? "/en/order/tracking" : "/pedidos/seguimiento"}?pedido=${encodeURIComponent(o.number)}&token=${encodeURIComponent(this.token(o.number))}`;
  }

  private async byToken(number: string, token: string): Promise<OrderFull> {
    const o = await this.prisma.order.findUnique({ where: { number }, include: orderInclude });
    if (!o || !verifySignedToken(this.cfg.accessSecret, "order", o.number, token)) throw new NotFoundException("Pedido no encontrado");
    return o;
  }

  async track(number: string, token: string, lang: Lang, tx?: string) {
    let o = await this.byToken(number, token);
    if (o.status === "PENDING_PAYMENT") {
      await this.refreshPayment(o, tx);
      o = await this.byToken(number, token);
    }
    return this.present(o, lang);
  }

  private canCancel = (o: Order) => (o.status === "PENDING_PAYMENT" || o.status === "RECEIVED") && !(o.paidAt && o.paymentMethod);

  async cancelByGuest(number: string, token: string, lang: Lang) {
    const o = await this.byToken(number, token);
    if (o.status !== "CANCELLED") {
      const ok = this.canCancel(o) && (await this.cancel(o, [o.status], { message: "Cancelado por el cliente" }));
      if (!ok) throw new ForbiddenException(m(lang, "Este pedido ya no se puede cancelar en línea: escríbenos por WhatsApp", "This order can no longer be cancelled online: write to us on WhatsApp"));
      if (o.status === "RECEIVED") void this.sendCancelled(o, "");
    }
    return this.track(number, token, lang);
  }

  private async present(o: OrderFull, lang: Lang) {
    const history = await this.prisma.orderEvent.findMany({ where: { orderId: o.id, status: { not: null } }, orderBy: { createdAt: "asc" }, select: { status: true, createdAt: true } });
    return {
      number: o.number,
      type: o.type,
      status: o.status,
      name: o.name,
      email: o.email,
      address: o.type === "DELIVERY" ? [o.line1, o.line2, o.neighborhood, o.city].filter(Boolean).join(", ") : null,
      location: { slug: o.location.slug, name: o.location.name, address: o.location.address, city: o.location.city, phone: o.location.phone, whatsapp: o.location.whatsapp },
      scheduledFor: o.scheduledFor?.toISOString() ?? null,
      estimatedAt: o.estimatedAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
      items: o.items.map((i) => ({
        slug: i.dishSlug, name: tr(i.name, i.nameEn, lang), image: i.image, notes: i.notes, quantity: i.quantity, unitPrice: i.unitPrice, total: i.total,
        options: (i.modifiers as unknown as PickedModifier[]).map((x) => tr(x.option, x.optionEn, lang)),
      })),
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      discount: o.discount,
      couponCode: o.couponCode,
      tip: o.tip,
      total: o.total,
      giftCardAmount: o.giftCardAmount,
      due: due(o),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      paid: Boolean(o.paidAt),
      holdUntil: o.holdUntil?.toISOString() ?? null,
      cancelReason: o.cancelReason,
      canCancel: this.canCancel(o),
      paymentMethods: o.status === "PENDING_PAYMENT" ? this.quotes.methods(due(o)) : [],
      history: history.map((h) => ({ status: h.status!, at: h.createdAt.toISOString() })),
    };
  }

  /** Pedidos de la cuenta («Mis pedidos»). */
  async mine(userId: string, lang: Lang) {
    const rows = await this.prisma.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50, include: orderInclude });
    return Promise.all(rows.map(async (o) => ({ ...(await this.present(o, lang)), token: this.token(o.number) })));
  }

  /**
   * Arma otra vez un pedido de la cuenta con la carta de hoy. Los platos que ya no se venden en la sede
   * van en `unavailable`; los que cambiaron de opciones, en `changed`, para que el cliente los revise.
   */
  async reorder(userId: string, number: string, lang: Lang, now = new Date()) {
    const o = await this.prisma.order.findFirst({ where: { number, userId }, include: orderInclude });
    if (!o) throw new NotFoundException(m(lang, "No encontramos ese pedido en tu cuenta", "We couldn't find that order in your account"));
    // Si la sede cerró, el pedido pasa a la principal (sin zona: el barrio se elige de nuevo).
    const location = o.location.active ? o.location : await this.prisma.location.findFirst({ where: { active: true }, orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }] });
    if (!location) throw new NotFoundException(m(lang, "Esa sede no está disponible", "That location is not available"));
    const zone = o.deliveryZoneId && location.id === o.locationId ? await this.prisma.deliveryZone.findFirst({ where: { id: o.deliveryZoneId, active: true } }) : null;
    const dishes = await this.prisma.dish.findMany({
      where: { slug: { in: o.items.map((i) => i.dishSlug) }, active: true, category: { active: true } },
      include: { locations: true, modifierGroups: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } } },
    });
    const bySlug = new Map(dishes.map((d) => [d.slug, d]));
    const unavailable: string[] = [];
    const changed: string[] = [];
    const lines = o.items.flatMap((i) => {
      const d = bySlug.get(i.dishSlug);
      const at = d?.locations.find((l) => l.locationId === location.id);
      const name = d ? tr(d.name, d.nameEn, lang) : tr(i.name, i.nameEn, lang);
      const match = d && (!d.locations.length || at) && !(d.soldOutUntil && d.soldOutUntil > now) ? matchOptions(d.modifierGroups, i.modifiers as unknown as PickedModifier[]) : null;
      if (!d || !match) {
        unavailable.push(name);
        return [];
      }
      if (match.changed) changed.push(name);
      return [{
        dish: d.slug, name, image: d.image, quantity: i.quantity, notes: i.notes ?? "",
        options: match.options.map((x) => x.id),
        optionNames: match.options.map((x) => tr(x.name, x.nameEn, lang)),
        unitPrice: (at?.price ?? d.price) + match.options.reduce((n, x) => n + x.priceDelta, 0),
      }];
    });
    return { type: o.type, location: location.slug, zoneId: zone?.id ?? null, neighborhood: zone ? o.neighborhood : null, lines, unavailable: [...new Set(unavailable)], changed: [...new Set(changed)] };
  }

  // ------------------------------------------------------------ correos

  private mailVars(o: OrderFull, forced?: Lang): Omit<OrderMail, "restaurant" | "webUrl"> {
    const lang = forced ?? (o.locale === "en" ? "en" : "es");
    const totals: [string, string][] = [["Subtotal", formatCop(o.subtotal)]];
    if (o.type === "DELIVERY") totals.push([m(lang, "Domicilio", "Delivery"), o.deliveryFee ? formatCop(o.deliveryFee) : m(lang, "Gratis", "Free")]);
    if (o.discount) totals.push([`${m(lang, "Descuento", "Discount")}${o.couponCode ? ` (${o.couponCode})` : ""}`, `- ${formatCop(o.discount)}`]);
    if (o.tip) totals.push([m(lang, "Propina", "Tip"), formatCop(o.tip)]);
    if (o.giftCardAmount) totals.push([m(lang, "Tarjeta de regalo", "Gift card"), `- ${formatCop(o.giftCardAmount)}`]);
    totals.push([o.giftCardAmount ? m(lang, "Por pagar", "Amount due") : "Total", formatCop(due(o))]);
    return {
      locale: lang,
      name: forced ? o.name : o.name.split(" ")[0],
      number: o.number,
      delivery: o.type === "DELIVERY",
      when: formatWhen(o.estimatedAt ?? o.createdAt, lang),
      place: o.type === "DELIVERY" ? [o.line1, o.line2, o.neighborhood, o.city].filter(Boolean).join(", ") : `${o.location.name} · ${o.location.address}, ${o.location.city}`,
      lines: o.items.map((i) => ({
        quantity: i.quantity,
        name: tr(i.name, i.nameEn, lang),
        details: [...(i.modifiers as unknown as PickedModifier[]).map((x) => tr(x.option, x.optionEn, lang)), i.notes].filter(Boolean).join(", "),
        total: formatCop(i.total),
      })),
      totals,
      payment: !o.paymentMethod
        ? m(lang, "Tarjeta de regalo", "Gift card")
        : o.paidAt
          ? m(lang, `Pagado con ${o.paymentMethod === "COD" ? "efectivo o datáfono" : PAYMENT_LABEL[o.paymentMethod]}`, `Paid with ${o.paymentMethod === "COD" ? "cash or card" : PAYMENT_LABEL[o.paymentMethod]}`)
          : o.type === "DELIVERY" ? m(lang, "Pagas al recibir", "Pay on delivery") : m(lang, "Pagas al recoger", "Pay at pickup"),
      trackUrl: `${this.cfg.webUrl}${this.trackPath({ number: o.number, locale: lang })}`,
    };
  }

  /** El pedido entró a la cocina: comprobante al cliente y aviso a la sede. */
  private async announce(o: OrderFull) {
    const settings = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { email: true } });
    const inbox = o.location.email ?? settings?.email;
    await Promise.all([
      this.mail.send(o.email, "orderReceived", this.mailVars(o)),
      inbox && this.mail.send(inbox, "orderNotify", { ...this.mailVars(o, "es"), phone: o.phone, email: o.email, notes: o.notes ?? "", adminUrl: `${this.cfg.webUrl}/admin/pedidos?pedido=${o.id}` }),
    ]);
  }

  sendReady(o: OrderFull) {
    return this.mail.send(o.email, "orderReady", this.mailVars(o));
  }

  sendCancelled(o: OrderFull, reason: string) {
    const refund = o.paidAt && o.paymentMethod ? "online" : o.giftCardAmount ? "giftCard" : "none";
    return this.mail.send(o.email, "orderCancelled", { ...this.mailVars(o), reason, refund });
  }
}
