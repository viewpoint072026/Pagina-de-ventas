import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type OrderStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { bogotaDate, bogotaDayRange } from "../restaurant/time";
import type { CouponDto, DeliveryZoneDto, OrderListDto, OrderStatusDto } from "./dto";
import { ACTIVE, orderInclude, OrdersService } from "./orders.service";

const PER_PAGE = 30;
const FLOW: OrderStatus[] = ["RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"];
const include = { ...orderInclude, location: { select: { id: true, name: true, slug: true } }, deliveryZone: { select: { name: true } } } as const;

/** Lo que no debe salir de la API ni siquiera hacia el panel. */
const omit = { accessTokenHash: true, idempotencyKey: true } as const;

/** Tablero de pedidos, historial, zonas de domicilio y cupones del panel. */
@Injectable()
export class OrdersAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  /** Pedidos en curso, los que esperan pago, los pagos por resolver y los últimos entregados de hoy. */
  async board(locationId?: string) {
    const { start } = bogotaDayRange(bogotaDate());
    const at = locationId ? { locationId } : {};
    const [active, pending, attention, done] = await Promise.all([
      this.prisma.order.findMany({ where: { ...at, status: { in: ACTIVE } }, orderBy: [{ estimatedAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }], include, omit }),
      this.prisma.order.count({ where: { ...at, status: "PENDING_PAYMENT" } }),
      // Cancelados que sí se pagaron: hay que reactivarlos o devolver el dinero.
      this.prisma.order.findMany({ where: { ...at, status: "CANCELLED", paymentStatus: "APPROVED", paymentMethod: { not: null }, isDemo: false }, orderBy: { cancelledAt: "desc" }, take: 20, include, omit }),
      this.prisma.order.findMany({ where: { ...at, status: "DELIVERED", events: { some: { status: "DELIVERED", createdAt: { gte: start } } } }, orderBy: { updatedAt: "desc" }, take: 20, include, omit }),
    ]);
    return { now: new Date().toISOString(), active, pendingPayment: pending, attention, done };
  }

  async list(q: OrderListDto) {
    const page = q.page ?? 1;
    const range = q.date ? bogotaDayRange(q.date) : null;
    const where: Prisma.OrderWhereInput = {
      locationId: q.location,
      status: q.status,
      type: q.type,
      ...(range && { createdAt: { gte: range.start, lt: range.end } }),
      ...(q.q && {
        OR: [
          { number: { contains: q.q.toUpperCase() } },
          { name: { contains: q.q, mode: "insensitive" } },
          { email: { contains: q.q.toLowerCase() } },
          ...(q.q.replace(/\D/g, "").length >= 4 ? [{ phone: { contains: q.q.replace(/\D/g, "") } }] : []),
        ],
      }),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include, omit }),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
  }

  async get(id: string) {
    const o = await this.prisma.order.findUnique({ where: { id }, include: { ...include, events: { orderBy: { createdAt: "desc" } } }, omit });
    if (!o) throw new NotFoundException("Pedido no encontrado");
    return o;
  }

  async setStatus(id: string, dto: OrderStatusDto, actorId: string) {
    const o = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!o) throw new NotFoundException("Pedido no encontrado");
    const to = dto.status;
    if (o.status === to) return this.get(id);

    if (to === "CANCELLED") {
      if (!(await this.orders.cancel(o, ["PENDING_PAYMENT", ...ACTIVE], { message: "Cancelado por el restaurante", reason: dto.reason, actorId }))) throw new ConflictException("Este pedido ya no se puede cancelar");
      void this.orders.sendCancelled(o, dto.reason ?? "");
      return this.get(id);
    }
    if (to === "REFUNDED") {
      if (o.paymentStatus !== "APPROVED") throw new BadRequestException("El pedido no tiene un pago para reembolsar");
      await this.orders.markRefunded(o, "Reembolso registrado", actorId);
      return this.get(id);
    }
    if (o.status === "CANCELLED" && to === "RECEIVED") {
      await this.orders.reactivate(o, actorId);
      return this.get(id);
    }

    // Avanza a cualquier paso siguiente o retrocede uno (para corregir un toque equivocado).
    const steps = o.type === "PICKUP" ? FLOW.filter((s) => s !== "OUT_FOR_DELIVERY") : FLOW;
    const from = steps.indexOf(o.status);
    const target = steps.indexOf(to);
    if (from < 0 || o.status === "DELIVERED" || target < 0 || target < from - 1) throw new BadRequestException("Ese cambio de estado no es posible");
    const delivered = to === "DELIVERED";
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, status: o.status },
        // Contra entrega se cobra al entregar.
        data: { status: to, ...(delivered && !o.paidAt && { paidAt: new Date(), paymentStatus: "APPROVED" as const }) },
      });
      if (!count) throw new ConflictException("Alguien más movió este pedido. Actualiza el tablero.");
      await tx.orderEvent.create({ data: { orderId: id, type: "status", status: to, actorId } });
      if (delivered) for (const i of o.items) if (i.dishId) await tx.dish.updateMany({ where: { id: i.dishId }, data: { soldCount: { increment: i.quantity } } });
    });
    if (target > from && to === (o.type === "PICKUP" ? "READY" : "OUT_FOR_DELIVERY")) void this.orders.sendReady(o);
    return this.get(id);
  }

  // ------------------------------------------------------------ zonas de domicilio

  async createZone(locationId: string, dto: DeliveryZoneDto) {
    if (!(await this.prisma.location.findUnique({ where: { id: locationId }, select: { id: true } }))) throw new NotFoundException("Sede no encontrada");
    const last = await this.prisma.deliveryZone.aggregate({ where: { locationId }, _max: { sortOrder: true } });
    return this.prisma.deliveryZone.create({ data: { ...dto, freeFrom: dto.freeFrom ?? null, locationId, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  }

  async updateZone(id: string, dto: DeliveryZoneDto) {
    if (!(await this.prisma.deliveryZone.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException("Zona no encontrada");
    return this.prisma.deliveryZone.update({ where: { id }, data: { ...dto, freeFrom: dto.freeFrom ?? null } });
  }

  /** Los pedidos guardan la dirección y el costo, así que borrar la zona no altera el historial. */
  async deleteZone(id: string) {
    const { count } = await this.prisma.deliveryZone.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException("Zona no encontrada");
  }

  // ------------------------------------------------------------ cupones

  async coupons() {
    const rows = await this.prisma.coupon.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] });
    return rows.map((c) => ({ ...c, startsOn: c.startsAt && bogotaDate(c.startsAt), endsOn: c.endsAt && bogotaDate(new Date(c.endsAt.getTime() - 1)) }));
  }

  private couponData({ startsOn, endsOn, ...dto }: CouponDto) {
    if (dto.type === "PERCENT" && (dto.value < 1 || dto.value > 90)) throw new BadRequestException("El porcentaje debe estar entre 1 y 90");
    if (dto.type === "FIXED" && dto.value < 500) throw new BadRequestException("Escribe el valor del descuento en pesos");
    if (dto.type === "FREE_DELIVERY" && dto.orderType === "PICKUP") throw new BadRequestException("El domicilio gratis no aplica para pedidos que se recogen");
    if (startsOn && endsOn && endsOn < startsOn) throw new BadRequestException("La fecha de fin es anterior a la de inicio");
    return {
      ...dto,
      value: dto.type === "FREE_DELIVERY" ? 0 : dto.value,
      description: dto.description ?? null,
      orderType: dto.orderType ?? null,
      maxUses: dto.maxUses ?? null,
      startsAt: startsOn ? bogotaDayRange(startsOn).start : null,
      endsAt: endsOn ? bogotaDayRange(endsOn).end : null,
      isDemo: false,
    };
  }

  async saveCoupon(id: string | null, dto: CouponDto) {
    const data = this.couponData(dto);
    try {
      return id ? await this.prisma.coupon.update({ where: { id }, data }) : await this.prisma.coupon.create({ data });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictException("Ya hay un cupón con ese código");
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") throw new NotFoundException("Cupón no encontrado");
      throw e;
    }
  }

  async deleteCoupon(id: string) {
    const c = await this.prisma.coupon.findUnique({ where: { id } });
    if (!c) throw new NotFoundException("Cupón no encontrado");
    if (c.usedCount) throw new ConflictException("El cupón ya se usó: desactívalo en lugar de borrarlo");
    await this.prisma.coupon.delete({ where: { id } });
  }
}
