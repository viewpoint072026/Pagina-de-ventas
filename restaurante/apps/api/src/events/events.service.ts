import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, type OnModuleInit } from "@nestjs/common";
import { Prisma, type Event, type EventRegistration, type Location, type PaymentMethod } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { randomToken, readableCode, signedToken, verifySignedToken } from "../common/crypto";
import { formatCop } from "../common/money";
import { MailService } from "../mail/mail.service";
import { PaymentsService, PAYMENT_LABEL } from "../payments/payments.service";
import type { Charge, PaymentUpdate } from "../payments/providers/provider";
import { PrismaService } from "../prisma/prisma.service";
import { tr, type Lang } from "../restaurant/restaurant.service";
import { formatWhen } from "../restaurant/time";
import type { EventDto, EventListDto, RegisterDto, RegistrationUpdateDto } from "./dto";

type EventWithLocation = Event & { location: Pick<Location, "name" | "address" | "city" | "slug"> | null };
type RegistrationWithEvent = EventRegistration & { event: EventWithLocation };

const locationSelect = { select: { name: true, address: true, city: true, slug: true } } as const;

/** Prefijo de las referencias de pago de inscripciones. */
export const EVENT_REF = "EV-";

@Injectable()
export class EventsService implements OnModuleInit {
  private readonly logger = new Logger("Events");

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  onModuleInit() {
    this.payments.registerTarget({ prefix: EVENT_REF, apply: (m, u, s) => this.applyPaymentUpdate(m, u, s) });
  }

  // ------------------------------------------------------------ cupos

  /** Cupos ocupados: confirmados más los que se están pagando en línea (apartados hasta holdUntil). */
  private async seatsTaken(eventIds: string[], db: Prisma.TransactionClient = this.prisma) {
    if (!eventIds.length) return new Map<string, number>();
    const rows = await db.eventRegistration.groupBy({
      by: ["eventId"],
      where: { eventId: { in: eventIds }, OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", holdUntil: { gt: new Date() } }] },
      _sum: { seats: true },
    });
    return new Map(rows.map((r) => [r.eventId, r._sum.seats ?? 0]));
  }

  private present(e: EventWithLocation, lang: Lang, taken: number) {
    return {
      id: e.id,
      slug: e.slug,
      title: tr(e.title, e.titleEn, lang),
      summary: tr(e.summary, e.summaryEn, lang),
      description: tr(e.description, e.descriptionEn, lang),
      image: e.image,
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      price: e.price,
      capacity: e.capacity,
      seatsLeft: e.capacity == null ? null : Math.max(0, e.capacity - taken),
      status: e.status,
      /** Se puede inscribir: publicado, no ha empezado y quedan cupos. */
      open: e.status === "PUBLISHED" && e.startsAt > new Date() && (e.capacity == null || e.capacity - taken > 0),
      location: e.location,
    };
  }

  private async assertEnabled() {
    const s = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { eventsEnabled: true } });
    if (s && !s.eventsEnabled) throw new NotFoundException("Los eventos no están disponibles");
  }

  // ------------------------------------------------------------ público

  async list(lang: Lang) {
    await this.assertEnabled();
    const events = await this.prisma.event.findMany({
      where: { status: { in: ["PUBLISHED", "CANCELLED"] }, endsAt: { gt: new Date() } },
      orderBy: { startsAt: "asc" },
      include: { location: locationSelect },
      take: 100,
    });
    const taken = await this.seatsTaken(events.map((e) => e.id));
    return events.map((e) => this.present(e, lang, taken.get(e.id) ?? 0));
  }

  async bySlug(slug: string, lang: Lang) {
    await this.assertEnabled();
    const e = await this.prisma.event.findUnique({ where: { slug }, include: { location: locationSelect } });
    if (!e || e.status === "DRAFT") throw new NotFoundException("Evento no encontrado");
    const taken = await this.seatsTaken([e.id]);
    const total = (seats: number) => e.price * seats;
    return {
      ...this.present(e, lang, taken.get(e.id) ?? 0),
      // Medios de pago para el máximo de cupos típico; el formulario recalcula con los cupos elegidos.
      paymentMethods: e.price > 0 ? this.payments.methods({ venue: true, total: total(1) }) : [],
    };
  }

  async register(slug: string, dto: RegisterDto, userId?: string) {
    await this.assertEnabled();
    const event = await this.prisma.event.findUnique({ where: { slug }, include: { location: locationSelect } });
    if (!event || event.status === "DRAFT") throw new NotFoundException("Evento no encontrado");
    if (event.status === "CANCELLED") throw new BadRequestException("Este evento se canceló");
    if (event.startsAt <= new Date()) throw new BadRequestException("Las inscripciones para este evento ya cerraron");

    const total = event.price * dto.seats;
    let method: PaymentMethod | null = null;
    if (total > 0) {
      if (!dto.method) throw new BadRequestException("Elige cómo quieres pagar");
      const option = this.payments.methods({ venue: true, total }).find((m) => m.method === dto.method);
      if (!option) throw new BadRequestException("Ese medio de pago no está disponible");
      if (!option.available) throw new BadRequestException(`Pagar en el restaurante está disponible para inscripciones hasta ${formatCop(option.maxTotal ?? 0)}`);
      method = dto.method;
    }
    const online = method !== null && method !== "COD";
    const holdUntil = online ? new Date(Date.now() + this.payments.holdMinutes() * 60_000) : null;

    const reg = await this.prisma.$transaction(async (tx) => {
      // Bloquea la fila del evento: dos inscripciones simultáneas no pueden pasarse del cupo.
      await tx.$executeRaw`SELECT 1 FROM "Event" WHERE id = ${event.id}::uuid FOR UPDATE`;
      if (event.capacity != null) {
        const taken = (await this.seatsTaken([event.id], tx)).get(event.id) ?? 0;
        const left = event.capacity - taken;
        if (left <= 0) throw new ConflictException("Ya no quedan cupos para este evento");
        if (dto.seats > left) throw new ConflictException(left === 1 ? "Solo queda 1 cupo" : `Solo quedan ${left} cupos`);
      }
      for (let attempt = 0; ; attempt++) {
        try {
          return await tx.eventRegistration.create({
            data: {
              code: `EV-${readableCode(6)}`,
              eventId: event.id,
              userId: userId ?? null,
              name: dto.name,
              email: dto.email,
              phone: dto.phone,
              seats: dto.seats,
              total,
              status: online ? "PENDING_PAYMENT" : "CONFIRMED",
              paymentMethod: method,
              paymentReference: method ? `${EVENT_REF}${randomToken(12)}` : null,
              holdUntil,
              locale: dto.locale ?? "es",
            },
            include: { event: { include: { location: locationSelect } } },
          });
        } catch (e) {
          if (attempt < 3 && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
          throw e;
        }
      }
    });

    const token = this.token(reg.code);
    let action: Awaited<ReturnType<NonNullable<ReturnType<PaymentsService["get"]>>["createCheckout"]>> = { type: "none" };
    if (online) {
      const provider = this.payments.get(method!)!;
      try {
        const name = await this.restaurantName();
        action = await provider.createCheckout(this.charge(reg, name), this.payments.context(this.returnPath(reg, token, reg.locale === "en"), method!, name));
      } catch (e) {
        this.logger.error(`No se pudo iniciar el pago de ${reg.code}: ${(e as Error).message}`);
        await this.prisma.eventRegistration.update({ where: { id: reg.id }, data: { status: "CANCELLED", cancelledAt: new Date(), holdUntil: null } });
        throw new BadGatewayException("La pasarela de pago no respondió. Inténtalo de nuevo o elige otro medio de pago.");
      }
    } else {
      void this.sendConfirmation(reg);
    }
    return { code: reg.code, token, status: reg.status, action, holdUntil: holdUntil?.toISOString() ?? null };
  }

  private charge(reg: RegistrationWithEvent, restaurant: string): Charge {
    const seats = reg.seats === 1 ? "1 cupo" : `${reg.seats} cupos`;
    return {
      reference: reg.paymentReference!,
      amount: reg.total,
      description: `${restaurant} · ${reg.event.title} (${seats})`,
      email: reg.email,
      fullName: reg.name,
      phone: reg.phone,
      expiresAt: reg.holdUntil,
      providerTransactionId: reg.providerTransactionId,
    };
  }

  /** Página del sitio a la que vuelve la persona (y que recibe en el correo). */
  private returnPath(reg: { code: string }, token: string, en: boolean) {
    return `${en ? "/en/events/registration" : "/eventos/inscripcion"}?codigo=${encodeURIComponent(reg.code)}&token=${encodeURIComponent(token)}`;
  }

  private async restaurantName() {
    const s = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { name: true } });
    return s?.name ?? this.cfg.restaurantName;
  }

  private placeOf(e: EventWithLocation) {
    return e.location ? `${e.location.name} · ${e.location.address}, ${e.location.city}` : this.cfg.restaurantName;
  }

  private token(code: string) {
    return signedToken(this.cfg.accessSecret, "event-registration", code);
  }

  private async sendConfirmation(reg: RegistrationWithEvent) {
    const locale = reg.locale === "en" ? "en" : "es";
    const t = this.token(reg.code);
    return this.mail.send(reg.email, "eventRegistration", {
      locale,
      name: reg.name.split(" ")[0],
      event: tr(reg.event.title, reg.event.titleEn, locale),
      when: formatWhen(reg.event.startsAt, locale),
      place: this.placeOf(reg.event),
      seats: reg.seats,
      total: formatCop(reg.total),
      code: reg.code,
      manageUrl: `${this.cfg.webUrl}${this.returnPath(reg, t, locale === "en")}`,
      payment: reg.total === 0 ? "free" : reg.paymentMethod === "COD" ? "venue" : "online",
    });
  }

  private async findByToken(code: string, token: string) {
    const reg = await this.prisma.eventRegistration.findUnique({ where: { code }, include: { event: { include: { location: locationSelect } } } });
    if (!reg || !verifySignedToken(this.cfg.accessSecret, "event-registration", reg.code, token)) throw new NotFoundException("Inscripción no encontrada");
    return reg;
  }

  private presentRegistration(reg: RegistrationWithEvent, lang: Lang) {
    const now = new Date();
    const paidOnline = Boolean(reg.paidAt) && reg.paymentMethod !== "COD";
    return {
      code: reg.code,
      name: reg.name,
      email: reg.email,
      seats: reg.seats,
      total: reg.total,
      status: reg.status,
      paymentMethod: reg.paymentMethod,
      paymentLabel: reg.paymentMethod ? PAYMENT_LABEL[reg.paymentMethod] : null,
      paid: Boolean(reg.paidAt),
      holdExpired: reg.status === "PENDING_PAYMENT" && (!reg.holdUntil || reg.holdUntil <= now),
      canCancel: reg.status !== "CANCELLED" && !paidOnline && reg.event.startsAt > now,
      event: {
        slug: reg.event.slug,
        title: tr(reg.event.title, reg.event.titleEn, lang),
        image: reg.event.image,
        startsAt: reg.event.startsAt.toISOString(),
        endsAt: reg.event.endsAt.toISOString(),
        status: reg.event.status,
        location: reg.event.location,
      },
    };
  }

  /** Estado de la inscripción (al volver de la pasarela o desde el enlace del correo). */
  async registration(code: string, token: string, lang: Lang, tx?: string) {
    let reg = await this.findByToken(code, token);
    if (reg.status === "PENDING_PAYMENT" && reg.paymentMethod) {
      const provider = this.payments.get(reg.paymentMethod);
      if (provider?.fetchStatus) {
        const update = await provider.fetchStatus(this.charge(reg, ""), tx).catch(() => null);
        if (update) {
          await this.applyPaymentUpdate(reg.paymentMethod, update, "return");
          reg = await this.findByToken(code, token);
        }
      }
    }
    return this.presentRegistration(reg, lang);
  }

  async cancelByGuest(code: string, token: string, lang: Lang) {
    const reg = await this.findByToken(code, token);
    const view = this.presentRegistration(reg, lang);
    if (reg.status === "CANCELLED") return view;
    if (!view.canCancel) {
      throw new ForbiddenException(
        reg.event.startsAt <= new Date() ? "El evento ya empezó; no se puede cancelar" : "Tu inscripción está pagada: escríbenos por WhatsApp para cancelarla y gestionar el reembolso",
      );
    }
    const updated = await this.prisma.eventRegistration.update({
      where: { id: reg.id },
      data: { status: "CANCELLED", cancelledAt: new Date(), holdUntil: null },
      include: { event: { include: { location: locationSelect } } },
    });
    if (reg.status === "CONFIRMED") void this.sendCancelled(updated);
    return this.presentRegistration(updated, lang);
  }

  private sendCancelled(reg: RegistrationWithEvent) {
    const locale = reg.locale === "en" ? "en" : "es";
    return this.mail.send(reg.email, "eventRegistrationCancelled", {
      locale,
      name: reg.name.split(" ")[0],
      event: tr(reg.event.title, reg.event.titleEn, locale),
      when: formatWhen(reg.event.startsAt, locale),
      code: reg.code,
    });
  }

  /** Notificación de la pasarela (webhook) o consulta al volver del pago. */
  async applyPaymentUpdate(method: PaymentMethod, u: PaymentUpdate, source: "webhook" | "return") {
    const reg = await this.prisma.eventRegistration.findUnique({ where: { paymentReference: u.reference }, include: { event: { include: { location: locationSelect } } } });
    if (!reg || reg.paymentMethod !== method) {
      this.logger.warn(`Notificación de ${method} para una inscripción desconocida: ${u.reference}`);
      return { ok: false };
    }
    if (u.amount !== undefined && u.amount !== reg.total) {
      this.logger.error(`Monto distinto en ${reg.code} (${source}): ${u.amount} vs ${reg.total}`);
      return { ok: false };
    }
    if (u.status === "APPROVED") {
      if (reg.paidAt) return { ok: true };
      const { count } = await this.prisma.eventRegistration.updateMany({
        where: { id: reg.id, paidAt: null },
        data: { status: "CONFIRMED", paidAt: new Date(), providerTransactionId: u.transactionId ?? reg.providerTransactionId, holdUntil: null },
      });
      if (count === 1) {
        if (reg.status === "CANCELLED" || (reg.holdUntil && reg.holdUntil < new Date())) {
          // Pago que llegó tarde: se confirma igual (ya se cobró) y queda en el registro para revisar el cupo.
          this.logger.warn(`Pago aprobado después de vencer el apartado: ${reg.code}. Revisa el cupo del evento.`);
        }
        void this.sendConfirmation({ ...reg, status: "CONFIRMED" });
      }
    } else if (u.status === "REFUNDED") {
      await this.prisma.eventRegistration.update({ where: { id: reg.id }, data: { status: "CANCELLED", cancelledAt: reg.cancelledAt ?? new Date(), holdUntil: null } });
    } else if (u.transactionId && u.transactionId !== reg.providerTransactionId) {
      // Rechazado o pendiente: la persona puede reintentar mientras dure el apartado.
      await this.prisma.eventRegistration.update({ where: { id: reg.id }, data: { providerTransactionId: u.transactionId } });
    }
    return { ok: true };
  }

  // ------------------------------------------------------------ panel

  async adminList(q: EventListDto) {
    const now = new Date();
    const when = q.when ?? "upcoming";
    const events = await this.prisma.event.findMany({
      where: when === "upcoming" ? { endsAt: { gt: now } } : when === "past" ? { endsAt: { lte: now } } : {},
      orderBy: { startsAt: when === "past" ? "desc" : "asc" },
      include: { location: locationSelect, registrations: { select: { status: true, seats: true, total: true, paidAt: true, holdUntil: true } } },
      take: 200,
    });
    return events.map(({ registrations, ...e }) => {
      const confirmed = registrations.filter((r) => r.status === "CONFIRMED");
      const pending = registrations.filter((r) => r.status === "PENDING_PAYMENT" && r.holdUntil && r.holdUntil > now);
      return {
        ...e,
        stats: {
          registrations: confirmed.length,
          seats: confirmed.reduce((n, r) => n + r.seats, 0),
          pendingSeats: pending.reduce((n, r) => n + r.seats, 0),
          collected: confirmed.filter((r) => r.paidAt).reduce((n, r) => n + r.total, 0),
          toCollect: confirmed.filter((r) => !r.paidAt).reduce((n, r) => n + r.total, 0),
        },
      };
    });
  }

  async adminGet(id: string) {
    const e = await this.prisma.event.findUnique({
      where: { id },
      include: { location: locationSelect, registrations: { orderBy: { createdAt: "desc" } } },
    });
    if (!e) throw new NotFoundException("Evento no encontrado");
    const now = new Date();
    return {
      ...e,
      registrations: e.registrations.map((r) => ({ ...r, holdActive: r.status === "PENDING_PAYMENT" && Boolean(r.holdUntil && r.holdUntil > now) })),
      paymentMethods: this.payments.status(),
    };
  }

  private validate(dto: EventDto) {
    const starts = new Date(dto.startsAt);
    const ends = new Date(dto.endsAt);
    if (ends <= starts) throw new BadRequestException("La hora de fin debe ser posterior a la de inicio");
    if (ends.getTime() - starts.getTime() > 14 * 86_400_000) throw new BadRequestException("Un evento no puede durar más de 14 días");
    return { starts, ends };
  }

  private async assertLocation(id?: string | null) {
    if (id && !(await this.prisma.location.findUnique({ where: { id }, select: { id: true } }))) throw new BadRequestException("La sede no existe");
  }

  async create(dto: EventDto) {
    const { starts, ends } = this.validate(dto);
    await this.assertLocation(dto.locationId);
    try {
      return await this.prisma.event.create({ data: { ...dto, startsAt: starts, endsAt: ends, capacity: dto.capacity ?? null } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictException("Ya hay un evento con ese enlace");
      throw e;
    }
  }

  async update(id: string, dto: EventDto) {
    const current = await this.prisma.event.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Evento no encontrado");
    const { starts, ends } = this.validate(dto);
    await this.assertLocation(dto.locationId);
    const taken = (await this.seatsTaken([id])).get(id) ?? 0;
    if (dto.capacity != null && dto.capacity < taken) throw new BadRequestException(`Ya hay ${taken} cupos ocupados: los cupos no pueden ser menos`);
    if (current.status === "CANCELLED" && dto.status !== "CANCELLED") throw new BadRequestException("Un evento cancelado no se puede reactivar: crea uno nuevo");
    let updated;
    try {
      updated = await this.prisma.event.update({ where: { id }, data: { ...dto, startsAt: starts, endsAt: ends, capacity: dto.capacity ?? null, isDemo: false } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictException("Ya hay un evento con ese enlace");
      throw e;
    }
    if (current.status !== "CANCELLED" && dto.status === "CANCELLED") await this.notifyCancellation(id);
    return updated;
  }

  /** Avisa a los inscritos que el evento se canceló y libera sus cupos. */
  private async notifyCancellation(eventId: string) {
    const regs = await this.prisma.eventRegistration.findMany({ where: { eventId, status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } }, include: { event: { include: { location: locationSelect } } } });
    await this.prisma.eventRegistration.updateMany({ where: { id: { in: regs.map((r) => r.id) } }, data: { status: "CANCELLED", cancelledAt: new Date(), holdUntil: null } });
    for (const r of regs.filter((r) => r.status === "CONFIRMED" || r.paidAt)) {
      const locale = r.locale === "en" ? "en" : "es";
      void this.mail.send(r.email, "eventCancelled", {
        locale,
        name: r.name.split(" ")[0],
        event: tr(r.event.title, r.event.titleEn, locale),
        when: formatWhen(r.event.startsAt, locale),
        paid: Boolean(r.paidAt),
      });
    }
    return regs.length;
  }

  async remove(id: string) {
    const e = await this.prisma.event.findUnique({ where: { id }, include: { _count: { select: { registrations: true } } } });
    if (!e) throw new NotFoundException("Evento no encontrado");
    if (e._count.registrations > 0) throw new ConflictException("El evento tiene inscripciones: cancélalo en lugar de borrarlo");
    await this.prisma.event.delete({ where: { id } });
  }

  async updateRegistration(id: string, dto: RegistrationUpdateDto) {
    const reg = await this.prisma.eventRegistration.findUnique({ where: { id }, include: { event: { include: { location: locationSelect } } } });
    if (!reg) throw new NotFoundException("Inscripción no encontrada");
    if (dto.action === "CANCELLED") {
      if (reg.status === "CANCELLED") return reg;
      const updated = await this.prisma.eventRegistration.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: new Date(), holdUntil: null }, include: { event: { include: { location: locationSelect } } } });
      if (reg.status === "CONFIRMED") void this.sendCancelled(updated);
      return updated;
    }
    if (reg.status === "CANCELLED") throw new BadRequestException("La inscripción está cancelada");
    if (dto.action === "PAID") {
      // Pago recibido en el restaurante (o por transferencia): queda confirmada y pagada.
      const updated = await this.prisma.eventRegistration.update({ where: { id }, data: { status: "CONFIRMED", paidAt: reg.paidAt ?? new Date(), holdUntil: null }, include: { event: { include: { location: locationSelect } } } });
      if (reg.status !== "CONFIRMED") void this.sendConfirmation(updated);
      return updated;
    }
    // CONFIRMED: confirma a mano una inscripción pendiente (sin marcarla pagada).
    if (reg.status === "CONFIRMED") return reg;
    const updated = await this.prisma.eventRegistration.update({ where: { id }, data: { status: "CONFIRMED", holdUntil: null }, include: { event: { include: { location: locationSelect } } } });
    void this.sendConfirmation(updated);
    return updated;
  }
}
