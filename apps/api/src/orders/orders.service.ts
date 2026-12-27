import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit,
} from "@nestjs/common";
import { Prisma, type Order, type OrderStatus, type PaymentMethod } from "@prisma/client";
import { randomBytes } from "crypto";
import { CONFIG, type AppConfig } from "../config";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import { randomToken, safeEqualHex, sha256 } from "../common/crypto";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, SHIPPING_LABEL } from "../common/labels";
import { PaymentsService } from "../payments/payments.service";
import type { PaymentAction, PaymentUpdate } from "../payments/providers/provider";
import type { CreateOrderDto } from "./dto";
import { PricingService } from "./pricing.service";

type Tx = Prisma.TransactionClient;

const orderInclude = {
  items: true,
  events: { orderBy: { createdAt: "asc" }, select: { type: true, status: true, message: true, createdAt: true } },
} satisfies Prisma.OrderInclude;
type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** Estados que permiten cada transición manual desde el panel. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["PAID", "PROCESSING", "CANCELLED"],
  PAID: ["PROCESSING", "SHIPPED", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("Orders");
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  onModuleInit() {
    // Libera el inventario de pedidos en línea que no se pagaron a tiempo.
    if (this.cfg.env !== "test") this.timer = setInterval(() => void this.expireUnpaid().catch((e) => this.logger.error(e)), 5 * 60_000);
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  checkoutOptions(total?: number) {
    return { payments: this.payments.methods(total), shipping: this.pricing.shippingOptions(total ?? 0) };
  }

  // ------------------------------------------------------------------ crear

  async create(dto: CreateOrderDto, userId?: string) {
    const provider = this.payments.get(dto.paymentMethod);
    if (!provider?.configured()) throw new BadRequestException("Ese método de pago no está disponible");
    if (dto.shippingMethod === "PICKUP" && !this.cfg.shipping.pickupEnabled) throw new BadRequestException("La recogida en tienda no está disponible");

    const quote = await this.pricing.quote(dto.items, { couponCode: dto.couponCode, shippingMethod: dto.shippingMethod, city: dto.address.city });
    const problem = quote.lines.find((l) => l.issue);
    if (problem) {
      throw new ConflictException(
        problem.issue === "unavailable"
          ? `"${problem.name}" (${problem.size} / ${problem.color}) ya no está disponible`
          : `Solo quedan ${problem.stock} unidades de "${problem.name}" (${problem.size} / ${problem.color})`,
      );
    }
    if (!quote.lines.length) throw new BadRequestException("Tu carrito está vacío");
    if (quote.shippingMethod !== dto.shippingMethod) throw new BadRequestException("El envío express no está disponible para esa ciudad");
    if (dto.couponCode && !quote.coupon?.valid) throw new BadRequestException(quote.coupon?.message ?? "Cupón inválido");
    const method = this.payments.methods(quote.total).find((m) => m.method === dto.paymentMethod);
    if (!method?.available) throw new BadRequestException(method?.reason ?? "Ese método de pago no está disponible");

    const token = randomToken();
    const online = dto.paymentMethod !== "COD";
    const order = await this.prisma.$transaction(async (tx) => {
      // Reserva de inventario: decremento condicional, nunca queda negativo.
      for (const l of quote.lines) {
        const { count } = await tx.productVariant.updateMany({ where: { id: l.variantId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
        if (count !== 1) throw new ConflictException(`Se agotó "${l.name}" (${l.size} / ${l.color}) mientras comprabas`);
        await tx.product.update({ where: { id: l.productId }, data: { soldCount: { increment: l.quantity } } });
      }
      if (dto.couponCode) {
        const c = await tx.coupon.findUniqueOrThrow({ where: { code: dto.couponCode } });
        const { count } = await tx.coupon.updateMany({
          where: { id: c.id, ...(c.maxUses !== null ? { usedCount: { lt: c.maxUses } } : {}) },
          data: { usedCount: { increment: 1 } },
        });
        if (count !== 1) throw new ConflictException("El cupón ya alcanzó su límite de usos");
      }
      const number = await this.nextNumber(tx);
      const created = await tx.order.create({
        data: {
          number,
          accessTokenHash: sha256(token),
          userId,
          email: dto.customer.email,
          firstName: dto.customer.firstName,
          lastName: dto.customer.lastName,
          phone: dto.customer.phone,
          documentType: dto.customer.documentType,
          documentNumber: dto.customer.documentNumber,
          line1: dto.address.line1,
          line2: dto.address.line2,
          city: dto.address.city,
          department: dto.address.department,
          postalCode: dto.address.postalCode,
          notes: dto.address.notes,
          shippingMethod: quote.shippingMethod,
          shippingCost: quote.shipping,
          subtotal: quote.subtotal,
          discount: quote.discount,
          total: quote.total,
          couponCode: quote.coupon?.valid ? quote.coupon.code : null,
          paymentMethod: dto.paymentMethod,
          paymentReference: `${number}-${randomBytes(3).toString("hex").toUpperCase()}`,
          paymentExpiresAt: online ? new Date(Date.now() + this.cfg.orderPaymentTtlMinutes * 60_000) : null,
          items: {
            create: quote.lines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId,
              productSlug: l.slug,
              name: l.name,
              sku: l.sku,
              size: l.size,
              color: l.color,
              image: l.image,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              total: l.total,
            })),
          },
          events: { create: { type: "created", status: "PENDING_PAYMENT", message: online ? `Esperando pago con ${PAYMENT_LABEL[dto.paymentMethod]}` : "Pago contra entrega: pendiente de confirmación" } },
        },
        include: orderInclude,
      });
      if (userId && dto.saveAddress) {
        const exists = await tx.address.findFirst({ where: { userId, line1: dto.address.line1, city: dto.address.city } });
        if (!exists) {
          const count = await tx.address.count({ where: { userId } });
          await tx.address.create({
            data: {
              userId,
              label: count ? "Otra" : "Principal",
              fullName: `${dto.customer.firstName} ${dto.customer.lastName}`,
              phone: dto.customer.phone,
              line1: dto.address.line1,
              line2: dto.address.line2,
              city: dto.address.city,
              department: dto.address.department,
              postalCode: dto.address.postalCode,
              isDefault: count === 0,
            },
          });
        }
      }
      return created;
    });

    let payment: PaymentAction = { type: "none" };
    try {
      payment = await provider.createCheckout(order, this.payments.urls(order.number, token, dto.paymentMethod.toLowerCase()));
    } catch (e) {
      this.logger.error(`No se pudo iniciar el pago del pedido ${order.number}: ${(e as Error).message}`);
      await this.cancel(order.id, "La pasarela no respondió al iniciar el pago");
      throw new BadRequestException("No pudimos conectar con la pasarela de pago. Intenta de nuevo o elige otro método.");
    }

    void this.sendConfirmation(order);
    return { order: this.present(order), token, payment };
  }

  /** Número legible y único: CN-AAMMDD-XXXX. */
  private async nextNumber(tx: Tx) {
    const d = new Date();
    const prefix = `CN-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    for (let i = 0; i < 5; i++) {
      const n = `${prefix}-${randomBytes(2).toString("hex").toUpperCase()}`;
      if (!(await tx.order.findUnique({ where: { number: n }, select: { id: true } }))) return n;
    }
    return `${prefix}-${randomBytes(4).toString("hex").toUpperCase()}`;
  }

  private sendConfirmation(o: FullOrder) {
    return this.mail.send(o.email, "orderConfirmation", {
      name: o.firstName,
      number: o.number,
      url: `${this.cfg.webUrl}/cuenta/pedidos/${o.number}`,
      items: o.items.map((i) => ({ name: i.name, variant: `${i.size} · ${i.color}`, quantity: i.quantity, total: i.total })),
      subtotal: o.subtotal,
      discount: o.discount,
      shipping: o.shippingCost,
      total: o.total,
      paymentLabel: PAYMENT_LABEL[o.paymentMethod],
    });
  }

  // ---------------------------------------------------------------- consultar

  present(o: FullOrder) {
    const { accessTokenHash: _h, paymentReference: _r, providerTransactionId: _t, userId: _u, ...rest } = o;
    return {
      ...rest,
      statusLabel: ORDER_STATUS_LABEL[o.status],
      paymentLabel: PAYMENT_LABEL[o.paymentMethod],
      shippingLabel: SHIPPING_LABEL[o.shippingMethod],
    };
  }

  async byToken(number: string, token: string) {
    const o = await this.prisma.order.findUnique({ where: { number }, include: orderInclude });
    if (!o || !safeEqualHex(o.accessTokenHash, sha256(token))) throw new NotFoundException("Pedido no encontrado");
    return o;
  }

  async mine(userId: string) {
    const rows = await this.prisma.order.findMany({ where: { userId }, include: orderInclude, orderBy: { createdAt: "desc" }, take: 100 });
    return rows.map((o) => this.present(o));
  }

  async mineOne(userId: string, number: string) {
    const o = await this.prisma.order.findFirst({ where: { number, userId }, include: orderInclude });
    if (!o) throw new NotFoundException("Pedido no encontrado");
    return this.present(o);
  }

  /** Reintenta el pago de un pedido aún pendiente (nueva URL de la pasarela). */
  async retryPayment(number: string, token: string) {
    const o = await this.byToken(number, token);
    if (o.status !== "PENDING_PAYMENT" || o.paymentMethod === "COD") throw new BadRequestException("Este pedido no tiene un pago pendiente");
    if (o.paymentExpiresAt && o.paymentExpiresAt < new Date()) throw new BadRequestException("El tiempo para pagar este pedido venció");
    const provider = this.payments.get(o.paymentMethod);
    if (!provider?.configured()) throw new BadRequestException("La pasarela ya no está disponible");
    return provider.createCheckout(o, this.payments.urls(o.number, token, o.paymentMethod.toLowerCase()));
  }

  /** Al volver de la pasarela: consulta el estado si la notificación aún no llegó. */
  async syncPayment(number: string, token: string, transactionId?: string) {
    const o = await this.byToken(number, token);
    if (o.status === "PENDING_PAYMENT") {
      const provider = this.payments.get(o.paymentMethod);
      const update = await provider?.fetchStatus?.(o, transactionId).catch(() => null);
      if (update) await this.applyPaymentUpdate(o.paymentMethod, update, "return");
    }
    return this.present(await this.byToken(number, token));
  }

  // ------------------------------------------------------------------- pagos

  /** Aplica una notificación ya verificada. Idempotente. */
  async applyPaymentUpdate(method: PaymentMethod, u: PaymentUpdate, source: "webhook" | "return") {
    const o = await this.prisma.order.findUnique({ where: { paymentReference: u.reference }, include: orderInclude });
    if (!o || o.paymentMethod !== method) {
      this.logger.warn(`Notificación de ${method} para una referencia desconocida: ${u.reference}`);
      return { ok: false };
    }
    if (u.amount !== undefined && u.amount !== o.total) {
      await this.event(o.id, "payment_amount_mismatch", null, `Monto recibido ${u.amount} distinto del total ${o.total}`, { source, ...u });
      this.logger.error(`Monto distinto en ${o.number}: ${u.amount} vs ${o.total}`);
      return { ok: false };
    }
    if (o.paymentStatus === u.status && o.providerTransactionId === (u.transactionId ?? o.providerTransactionId)) return { ok: true };

    if (u.status === "APPROVED") {
      if (o.status === "PENDING_PAYMENT") {
        const { count } = await this.prisma.order.updateMany({
          where: { id: o.id, status: "PENDING_PAYMENT" },
          data: { status: "PAID", paymentStatus: "APPROVED", providerTransactionId: u.transactionId, paymentExpiresAt: null },
        });
        if (count === 1) {
          await this.event(o.id, "payment_approved", "PAID", `Pago aprobado (${PAYMENT_LABEL[method]})`, { source, transactionId: u.transactionId });
          void this.notifyStatus(o, "PAID");
        }
      } else if (o.status === "CANCELLED") {
        // Pago que llegó tarde: el inventario ya se liberó. Lo revisa la tienda.
        await this.prisma.order.update({ where: { id: o.id }, data: { paymentStatus: "APPROVED", providerTransactionId: u.transactionId } });
        await this.event(o.id, "payment_after_cancel", null, "Pago aprobado después de cancelar el pedido: revisar reembolso o reactivar", { source, transactionId: u.transactionId });
      }
    } else if (["DECLINED", "VOIDED", "ERROR"].includes(u.status)) {
      await this.prisma.order.update({ where: { id: o.id }, data: { paymentStatus: u.status, providerTransactionId: u.transactionId ?? o.providerTransactionId } });
      await this.event(o.id, "payment_failed", null, `Pago ${u.status === "DECLINED" ? "rechazado" : u.status === "VOIDED" ? "anulado" : "con error"} en ${PAYMENT_LABEL[method]}`, { source, transactionId: u.transactionId });
      // El pedido sigue pendiente para que la persona pueda reintentar hasta que venza.
    } else if (u.status === "REFUNDED" && o.status !== "REFUNDED") {
      await this.changeStatus(o.id, "REFUNDED", { message: `Reembolso registrado en ${PAYMENT_LABEL[method]}` });
    }
    return { ok: true };
  }

  // ------------------------------------------------------------- transiciones

  async changeStatus(orderId: string, to: OrderStatus, opts: { actorId?: string; message?: string; trackingNumber?: string; carrier?: string } = {}) {
    const o = await this.prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
    if (!o) throw new NotFoundException("Pedido no encontrado");
    if (o.status === to) return this.present(o);
    if (!NEXT_STATUS[o.status].includes(to)) throw new BadRequestException(`No se puede pasar de "${ORDER_STATUS_LABEL[o.status]}" a "${ORDER_STATUS_LABEL[to]}"`);
    if (to === "SHIPPED" && o.shippingMethod !== "PICKUP" && !opts.trackingNumber && !o.trackingNumber) {
      throw new BadRequestException("Agrega el número de guía para marcar el pedido como enviado");
    }
    const restock = (to === "CANCELLED" || (to === "REFUNDED" && ["PAID", "PROCESSING"].includes(o.status)));
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: o.id, status: o.status },
        data: {
          status: to,
          trackingNumber: opts.trackingNumber ?? undefined,
          carrier: opts.carrier ?? undefined,
          paymentExpiresAt: null,
          // Contra entrega: el pago se registra al entregar.
          ...(o.paymentMethod === "COD" && to === "DELIVERED" ? { paymentStatus: "APPROVED" as const } : {}),
          ...(to === "REFUNDED" && o.paymentStatus === "APPROVED" ? { paymentStatus: "REFUNDED" as const } : {}),
          ...(o.paymentMethod !== "COD" && to === "PAID" ? { paymentStatus: "APPROVED" as const } : {}),
        },
      });
      if (count !== 1) throw new ConflictException("El pedido cambió mientras tanto. Recarga e inténtalo de nuevo.");
      if (restock) await this.releaseStock(tx, o);
      await tx.orderEvent.create({ data: { orderId: o.id, type: "status", status: to, message: opts.message ?? ORDER_STATUS_LABEL[to], actorId: opts.actorId } });
    });
    void this.notifyStatus({ ...o, trackingNumber: opts.trackingNumber ?? o.trackingNumber }, to);
    return this.present((await this.prisma.order.findUniqueOrThrow({ where: { id: o.id }, include: orderInclude })));
  }

  private async cancel(orderId: string, message: string) {
    try {
      await this.changeStatus(orderId, "CANCELLED", { message });
    } catch (e) {
      this.logger.error(`No se pudo cancelar ${orderId}: ${(e as Error).message}`);
    }
  }

  private async releaseStock(tx: Tx, o: FullOrder) {
    for (const i of o.items) {
      if (i.variantId) await tx.productVariant.updateMany({ where: { id: i.variantId }, data: { stock: { increment: i.quantity } } });
      if (i.productId) await tx.product.updateMany({ where: { id: i.productId, soldCount: { gte: i.quantity } }, data: { soldCount: { decrement: i.quantity } } });
    }
    if (o.couponCode) await tx.coupon.updateMany({ where: { code: o.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
  }

  /** Cancela los pedidos con pago en línea que no se pagaron a tiempo. */
  async expireUnpaid(now = new Date()) {
    const stale = await this.prisma.order.findMany({
      where: { status: "PENDING_PAYMENT", paymentMethod: { not: "COD" }, paymentExpiresAt: { lt: now } },
      select: { id: true },
      take: 200,
    });
    for (const s of stale) await this.cancel(s.id, "Cancelado automáticamente: el pago no se completó a tiempo");
    return stale.length;
  }

  private async event(orderId: string, type: string, status: OrderStatus | null, message: string, data?: unknown) {
    await this.prisma.orderEvent.create({ data: { orderId, type, status, message, data: data as Prisma.InputJsonValue } });
  }

  private notifyStatus(o: Pick<Order, "email" | "firstName" | "number" | "trackingNumber">, status: OrderStatus) {
    if (!["PAID", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"].includes(status)) return;
    return this.mail.send(o.email, "orderStatus", {
      name: o.firstName,
      number: o.number,
      url: `${this.cfg.webUrl}/cuenta/pedidos/${o.number}`,
      statusLabel: ORDER_STATUS_LABEL[status],
      tracking: status === "SHIPPED" ? o.trackingNumber : null,
    });
  }

}
