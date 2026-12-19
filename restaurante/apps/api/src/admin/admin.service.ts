import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { OrderStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { bogotaDate, bogotaDayRange, bogotaTime } from "../restaurant/time";
import type { UserListDto, UserUpdateDto } from "./dto";

const PER_PAGE = 25;
/** Pedidos que cuentan como venta: pagados o contra entrega en curso. */
const SOLD: OrderStatus[] = ["RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"];
const ACTIVE_ORDER: OrderStatus[] = ["RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY"];

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resumen del día (hora de Bogotá): reservas, pedidos, ventas y pendientes del equipo. */
  async summary(date = bogotaDate()) {
    const { start, end } = bogotaDayRange(date);
    const now = new Date();
    const week = bogotaDayRange(bogotaDate(start, -6)).start;
    const today = { gte: start, lt: end };

    const [reservations, waitlist, ordersByStatus, sales, activeOrders, series, pendingReviews, unreadMessages, privateRequests, events, soldOut, counts] =
      await Promise.all([
        this.prisma.reservation.findMany({
          where: { startsAt: today, status: { not: "CANCELLED" } },
          orderBy: { startsAt: "asc" },
          select: { id: true, code: true, startsAt: true, partySize: true, name: true, status: true, occasion: true, location: { select: { name: true } }, area: { select: { name: true } } },
        }),
        this.prisma.waitlistEntry.count({ where: { desiredAt: today, status: "WAITING" } }),
        this.prisma.order.groupBy({ by: ["status"], where: { createdAt: today }, _count: { _all: true } }),
        this.prisma.order.aggregate({ where: { createdAt: today, status: { in: SOLD } }, _sum: { total: true, tip: true }, _count: { _all: true } }),
        this.prisma.order.findMany({
          where: { status: { in: ACTIVE_ORDER } },
          orderBy: { createdAt: "asc" },
          take: 8,
          select: { id: true, number: true, type: true, status: true, total: true, name: true, createdAt: true, scheduledFor: true, location: { select: { name: true } } },
        }),
        this.prisma.order.findMany({ where: { createdAt: { gte: week, lt: end }, status: { in: SOLD } }, select: { createdAt: true, total: true } }),
        this.prisma.review.count({ where: { status: "PENDING" } }),
        this.prisma.contactMessage.count({ where: { handled: false } }),
        this.prisma.privateEventRequest.count({ where: { status: "NEW" } }),
        this.prisma.event.findMany({
          where: { status: "PUBLISHED", startsAt: { gte: now } },
          orderBy: { startsAt: "asc" },
          take: 3,
          select: { id: true, title: true, startsAt: true, capacity: true, registrations: { where: { status: "CONFIRMED" }, select: { seats: true } } },
        }),
        this.prisma.dish.findMany({ where: { soldOutUntil: { gt: now } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
        Promise.all([this.prisma.dish.count({ where: { active: true } }), this.prisma.menuCategory.count({ where: { active: true } }), this.prisma.location.count({ where: { active: true } })]),
      ]);

    const byDay = new Map<string, { revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) byDay.set(bogotaDate(start, -i), { revenue: 0, orders: 0 });
    for (const o of series) {
      const d = byDay.get(bogotaDate(o.createdAt));
      if (d) {
        d.revenue += o.total;
        d.orders++;
      }
    }

    return {
      date,
      reservations: {
        count: reservations.length,
        covers: reservations.reduce((n, r) => n + r.partySize, 0),
        waitlist,
        upcoming: reservations
          .filter((r) => r.startsAt >= new Date(now.getTime() - 30 * 60_000) && ["PENDING", "CONFIRMED"].includes(r.status))
          .slice(0, 8)
          .map((r) => ({ ...r, time: bogotaTime(r.startsAt), location: r.location.name, area: r.area?.name ?? null })),
      },
      orders: {
        count: ordersByStatus.reduce((n, g) => n + g._count._all, 0),
        byStatus: Object.fromEntries(ordersByStatus.map((g) => [g.status, g._count._all])) as Partial<Record<OrderStatus, number>>,
        sales: sales._sum.total ?? 0,
        tips: sales._sum.tip ?? 0,
        paidCount: sales._count._all,
        averageTicket: sales._count._all ? Math.round((sales._sum.total ?? 0) / sales._count._all) : 0,
        active: activeOrders.map((o) => ({ ...o, location: o.location.name, time: bogotaTime(o.scheduledFor ?? o.createdAt) })),
      },
      salesSeries: [...byDay.entries()].map(([d, v]) => ({ date: d, ...v })),
      pending: { reviews: pendingReviews, messages: unreadMessages, privateEvents: privateRequests },
      events: events.map(({ registrations, ...e }) => ({ ...e, seatsTaken: registrations.reduce((n, r) => n + r.seats, 0) })),
      soldOut,
      catalog: { dishes: counts[0], categories: counts[1], locations: counts[2] },
    };
  }

  async users(q: UserListDto) {
    const page = q.page ?? 1;
    const where: Prisma.UserWhereInput = {
      ...(q.role ? { role: q.role } : {}),
      ...(q.q
        ? { OR: [{ email: { contains: q.q.toLowerCase() } }, { firstName: { contains: q.q, mode: "insensitive" } }, { lastName: { contains: q.q, mode: "insensitive" } }] }
        : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        select: {
          id: true, email: true, firstName: true, lastName: true, phone: true, role: true, status: true, createdAt: true, lastLoginAt: true,
          _count: { select: { orders: true, reservations: true } },
        },
      }),
    ]);
    return { items: rows, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
  }

  async updateUser(id: string, dto: UserUpdateDto, actorId: string) {
    if (id === actorId && (dto.role === "CUSTOMER" || dto.status === "SUSPENDED")) throw new BadRequestException("No puedes quitarte el acceso a ti mismo");
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw new NotFoundException("Usuario no encontrado");
    const updated = await this.prisma.user.update({ where: { id }, data: dto, select: { id: true, email: true, role: true, status: true } });
    // Suspender o cambiar el rol cierra sus sesiones.
    if (dto.status === "SUSPENDED" || (dto.role && dto.role !== u.role)) {
      await this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "admin_change" } });
    }
    return updated;
  }
}
