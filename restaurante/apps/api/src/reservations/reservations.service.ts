import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Prisma, type DiningArea, type Location, type Reservation, type ReservationStatus } from "@prisma/client";
import { randomBytes } from "crypto";
import { CONFIG, type AppConfig } from "../config";
import { randomToken, safeEqualHex, sha256 } from "../common/crypto";
import { MailService } from "../mail/mail.service";
import type { ReservationMail } from "../mail/reservation-templates";
import { PrismaService } from "../prisma/prisma.service";
import { tr, weekly, type Lang } from "../restaurant/restaurant.service";
import { bogotaDate, bogotaDayRange, bogotaTime, dateOnly, toMinutes, ymdOf } from "../restaurant/time";
import {
  daySlots, durationFor, fits, hoursFor, HOLDS_TABLE, MAX_DAYS_AHEAD, MAX_PARTY_ONLINE, MIN_NOTICE_MIN, occupancy, slotMinutes, type Booking, type DayHours,
} from "./availability";
import type {
  AdminReservationDto, AdminReservationUpdateDto, AdminWaitlistDto, AreaDto, AvailabilityQueryDto, ChangeReservationDto, CreateReservationDto, ManageDto, MyChangeDto, WaitlistDto,
} from "./dto";

type Tx = Prisma.TransactionClient;
type LocationWithAreas = Location & { areas: DiningArea[] };
type ReservationFull = Reservation & { location: Location; area: DiningArea | null };

/** Mensajes de error en el idioma del cliente. */
const m = (lang: Lang, es: string, en: string) => (lang === "en" ? en : es);
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REMINDER_EVERY_MS = 15 * 60_000;

/** Fecha larga en el idioma del cliente: «sábado, 19 de diciembre» / «Saturday, December 19». */
export function longDate(ymd: string, lang: Lang) {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
}

/** Instante UTC de una fecha y hora de Bogotá. Las franjas después de medianoche llegan como 00:00–05:59 del mismo día de servicio. */
function slotInstant(ymd: string, time: string, hours: DayHours): Date | null {
  const start = bogotaDayRange(ymd).start;
  const wanted = toMinutes(time);
  const minutes = slotMinutes(hours.shifts).find((x) => x % 1440 === wanted);
  return minutes === undefined ? null : new Date(start.getTime() + minutes * 60_000);
}

@Injectable()
export class ReservationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("Reservas");
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  onModuleInit() {
    if (this.cfg.env === "test") return;
    this.timer = setInterval(() => void this.sendReminders().catch((e) => this.logger.error(`Recordatorios: ${(e as Error).message}`)), REMINDER_EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ================================================================ sitio público

  /** Sedes, zonas y reglas que necesita el formulario por pasos. */
  async options(lang: Lang) {
    const [settings, locations] = await Promise.all([
      this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { reservationsEnabled: true, whatsapp: true, phone: true } }),
      this.prisma.location.findMany({
        where: { active: true },
        orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
        include: {
          hours: true,
          areas: { where: { active: true }, orderBy: { sortOrder: "asc" } },
          specialDays: { where: { date: { gte: dateOnly(bogotaDate()) } }, orderBy: { date: "asc" } },
        },
      }),
    ]);
    return {
      enabled: settings?.reservationsEnabled ?? true,
      today: bogotaDate(),
      maxDaysAhead: MAX_DAYS_AHEAD,
      maxPartySize: MAX_PARTY_ONLINE,
      minNoticeMinutes: MIN_NOTICE_MIN,
      whatsapp: settings?.whatsapp ?? null,
      phone: settings?.phone ?? null,
      locations: locations
        .filter((l) => l.areas.length > 0)
        .map((l) => ({
          slug: l.slug,
          name: l.name,
          address: l.address,
          neighborhood: l.neighborhood,
          city: l.city,
          phone: l.phone,
          whatsapp: l.whatsapp,
          isMain: l.isMain,
          hours: weekly(l.hours),
          specialDays: l.specialDays.map((d) => ({ date: ymdOf(d.date), closed: d.closed, open: d.open, close: d.close, note: d.note ? tr(d.note, d.noteEn, lang) : null })),
          areas: l.areas.map((a) => ({ slug: a.slug, name: tr(a.name, a.nameEn, lang), maxPartySize: a.maxPartySize })),
        })),
    };
  }

  /** Franjas de un día para un grupo, con las zonas que tienen cupo. */
  async availability(q: AvailabilityQueryDto) {
    const lang = q.lang ?? "es";
    await this.ensureEnabled(lang);
    const location = await this.locationBySlug(q.location, lang);
    this.checkDateWindow(q.date, lang);
    const hours = await this.hoursOn(location.id, q.date);
    const bookings = await this.bookings(this.prisma, location.id, q.date);
    const areas = location.areas.filter((a) => a.active);
    const slots = daySlots({ dayStart: bogotaDayRange(q.date).start, hours, areas, bookings, partySize: q.party, now: new Date() });
    const bySlug = new Map(areas.map((a) => [a.id, a.slug]));
    return {
      date: q.date,
      closed: hours.closed,
      note: hours.note ? hours.note : null,
      tooLarge: areas.every((a) => q.party > a.maxPartySize),
      areas: areas.map((a) => ({ slug: a.slug, name: tr(a.name, a.nameEn, lang), maxPartySize: a.maxPartySize })),
      slots: slots.map((s) => ({ time: s.time, areas: s.areaIds.map((id) => bySlug.get(id)!) })),
    };
  }

  async create(dto: CreateReservationDto, userId?: string) {
    const lang = dto.locale ?? "es";
    await this.ensureEnabled(lang);
    const location = await this.locationBySlug(dto.location, lang);
    this.checkDateWindow(dto.date, lang);
    const token = randomToken();
    const reservation = await this.prisma.$transaction(async (tx) => {
      const { startsAt, area } = await this.claimSlot(tx, location, dto, lang);
      return tx.reservation.create({
        data: {
          code: await this.newCode(tx),
          manageTokenHash: sha256(token),
          locationId: location.id,
          areaId: area.id,
          userId: userId ?? null,
          startsAt,
          durationMin: durationFor(dto.partySize),
          partySize: dto.partySize,
          name: dto.name,
          email: dto.email,
          phone: dto.phone,
          occasion: dto.occasion ?? null,
          notes: dto.notes ?? null,
          locale: lang,
          status: "CONFIRMED",
        },
        include: { location: true, area: true },
      });
    });
    void this.notify(reservation, "reservationConfirmed", token);
    return { ...this.present(reservation, lang), token, manageUrl: this.manageUrl(reservation, token) };
  }

  async joinWaitlist(dto: WaitlistDto) {
    const lang = dto.locale ?? "es";
    await this.ensureEnabled(lang);
    const location = await this.locationBySlug(dto.location, lang);
    this.checkDateWindow(dto.date, lang);
    const hours = await this.hoursOn(location.id, dto.date);
    const desiredAt = slotInstant(dto.date, dto.time, hours);
    if (!desiredAt) throw new BadRequestException(m(lang, "Esa hora está fuera del horario de la sede", "That time is outside the location's opening hours"));
    const area = dto.area ? location.areas.find((a) => a.slug === dto.area && a.active) : null;
    const dup = await this.prisma.waitlistEntry.findFirst({ where: { locationId: location.id, desiredAt, phone: dto.phone, status: "WAITING" } });
    if (dup) throw new ConflictException(m(lang, "Ya estás en la lista de espera para esa hora", "You're already on the waitlist for that time"));
    const entry = await this.prisma.waitlistEntry.create({
      data: {
        locationId: location.id,
        areaId: area?.id ?? null,
        desiredAt,
        partySize: dto.partySize,
        name: dto.name,
        email: dto.email ?? null,
        phone: dto.phone,
        notes: dto.notes ?? null,
        locale: lang,
      },
    });
    if (entry.email) {
      void this.mail.send(entry.email, "waitlistJoined", { locale: lang, name: entry.name, date: longDate(dto.date, lang), time: dto.time, partySize: entry.partySize, location: location.name, bookUrl: this.bookUrl(lang) });
    }
    const position = await this.prisma.waitlistEntry.count({ where: { locationId: location.id, status: "WAITING", desiredAt: { gte: bogotaDayRange(dto.date).start, lt: bogotaDayRange(dto.date).end }, createdAt: { lte: entry.createdAt } } });
    return { id: entry.id, position, date: dto.date, time: dto.time, partySize: entry.partySize, location: location.name };
  }

  /** La reserva que abre el enlace del correo (código + token secreto). */
  async manage(dto: ManageDto) {
    const lang = dto.lang ?? "es";
    const r = await this.byToken(dto, lang);
    return this.present(r, (r.locale as Lang) === "en" && !dto.lang ? "en" : lang);
  }

  async change(dto: ChangeReservationDto) {
    const lang = dto.lang ?? "es";
    // El cliente conserva su enlace: el correo lleva el mismo token.
    return this.applyChange(await this.byToken(dto, lang), dto, lang, dto.token);
  }

  /** Cambio desde la cuenta, sin el token del correo: la confirmación lleva un enlace nuevo. */
  async changeMine(userId: string, code: string, dto: MyChangeDto) {
    const lang = dto.lang ?? "es";
    return this.applyChange(await this.ownedBy(userId, code, lang), dto, lang);
  }

  private async applyChange(current: ReservationFull, dto: MyChangeDto, lang: Lang, token?: string) {
    this.ensureModifiable(current, lang);
    const location = await this.prisma.location.findUnique({ where: { id: current.locationId }, include: { areas: true } });
    this.checkDateWindow(dto.date, lang);
    const updated = await this.prisma.$transaction(async (tx) => {
      const { startsAt, area } = await this.claimSlot(tx, location!, { ...dto, area: dto.area ?? current.area?.slug ?? null }, lang, current.id);
      return tx.reservation.update({
        where: { id: current.id },
        data: { startsAt, areaId: area.id, partySize: dto.partySize, durationMin: durationFor(dto.partySize), reminderSentAt: null },
        include: { location: true, area: true },
      });
    });
    void this.notify(updated, "reservationChanged", token);
    return this.present(updated, lang);
  }

  async cancel(dto: ManageDto) {
    const lang = dto.lang ?? "es";
    return this.applyCancel(await this.byToken(dto, lang), lang);
  }

  async cancelMine(userId: string, code: string, lang: Lang) {
    return this.applyCancel(await this.ownedBy(userId, code, lang), lang);
  }

  private async applyCancel(r: ReservationFull, lang: Lang) {
    this.ensureModifiable(r, lang);
    const updated = await this.prisma.reservation.update({ where: { id: r.id }, data: { status: "CANCELLED", cancelledAt: new Date() }, include: { location: true, area: true } });
    void this.notify(updated, "reservationCancelled", undefined, false);
    return this.present(updated, lang);
  }

  /** Reservas del cliente con sesión («Mis reservas»). */
  async mine(userId: string, lang: Lang) {
    const list = await this.prisma.reservation.findMany({ where: { userId }, orderBy: { startsAt: "desc" }, take: 50, include: { location: true, area: true } });
    return list.map((r) => this.present(r, lang));
  }

  // ================================================================ recordatorios

  /**
   * Envía el recordatorio de las reservas de las próximas 24 horas (una sola vez por reserva).
   * No se recuerda lo que se reservó hace menos de 12 horas: la confirmación sigue fresca.
   */
  async sendReminders(now = new Date()) {
    const due = await this.prisma.reservation.findMany({
      where: {
        status: { in: ["CONFIRMED", "PENDING"] },
        reminderSentAt: null,
        email: { not: "" },
        startsAt: { gt: new Date(now.getTime() + 2 * 3_600_000), lte: new Date(now.getTime() + 24 * 3_600_000) },
      },
      include: { location: true, area: true },
      take: 200,
    });
    let sent = 0;
    for (const r of due) {
      if (r.startsAt.getTime() - r.createdAt.getTime() < 12 * 3_600_000) continue;
      // Se marca primero: si dos instancias corren a la vez, solo una envía.
      const { count } = await this.prisma.reservation.updateMany({ where: { id: r.id, reminderSentAt: null }, data: { reminderSentAt: now } });
      if (!count) continue;
      void this.notify(r, "reservationReminder");
      sent++;
    }
    return sent;
  }

  // ================================================================ panel

  /** Día de una sede: reservas, lista de espera y ocupación por franja y zona. */
  async adminDay(locationId: string, date: string) {
    const location = await this.prisma.location.findUnique({ where: { id: locationId }, include: { areas: { orderBy: { sortOrder: "asc" } } } });
    if (!location) throw new NotFoundException("Sede no encontrada");
    const { start, end } = bogotaDayRange(date);
    const hours = await this.hoursOn(locationId, date);
    const [reservations, waitlist] = await Promise.all([
      this.prisma.reservation.findMany({
        where: { locationId, startsAt: { gte: start, lt: new Date(end.getTime() + 6 * 3_600_000) } },
        orderBy: { startsAt: "asc" },
        include: { area: { select: { id: true, name: true } }, user: { select: { id: true, email: true } } },
      }),
      this.prisma.waitlistEntry.findMany({ where: { locationId, desiredAt: { gte: start, lt: new Date(end.getTime() + 6 * 3_600_000) } }, orderBy: [{ desiredAt: "asc" }, { createdAt: "asc" }], include: { area: { select: { name: true } } } }),
    ]);
    // Las de madrugada solo cuentan para este día si caen dentro de sus franjas.
    const dayMinutes = new Set(slotMinutes(hours.shifts));
    const belongs = (at: Date) => at < end || dayMinutes.has(Math.round((at.getTime() - start.getTime()) / 60_000));
    const ofDay = reservations.filter((r) => belongs(r.startsAt));
    const bookings: Booking[] = ofDay.filter((r) => (HOLDS_TABLE as readonly string[]).includes(r.status));
    const areas = location.areas;
    const active = ofDay.filter((r) => r.status !== "CANCELLED");
    return {
      date,
      location: { id: location.id, name: location.name, slug: location.slug },
      hours,
      areas: areas.map((a) => ({ id: a.id, name: a.name, capacity: a.capacity, maxPartySize: a.maxPartySize, active: a.active })),
      totals: {
        reservations: active.filter((r) => r.status !== "NO_SHOW").length,
        covers: active.filter((r) => r.status !== "NO_SHOW").reduce((n, r) => n + r.partySize, 0),
        seated: ofDay.filter((r) => r.status === "SEATED").length,
        noShows: ofDay.filter((r) => r.status === "NO_SHOW").length,
        cancelled: ofDay.filter((r) => r.status === "CANCELLED").length,
        waiting: waitlist.filter((w) => w.status === "WAITING").length,
      },
      occupancy: occupancy({ dayStart: start, hours, areas: areas.filter((a) => a.active), bookings }),
      reservations: ofDay.map((r) => ({
        id: r.id,
        code: r.code,
        time: bogotaTime(r.startsAt),
        startsAt: r.startsAt,
        durationMin: r.durationMin,
        partySize: r.partySize,
        name: r.name,
        email: r.email,
        phone: r.phone,
        occasion: r.occasion,
        notes: r.notes,
        status: r.status,
        locale: r.locale,
        areaId: r.areaId,
        area: r.area?.name ?? null,
        hasAccount: Boolean(r.user),
        isDemo: r.isDemo,
        createdAt: r.createdAt,
      })),
      waitlist: waitlist.map((w) => ({
        id: w.id,
        time: bogotaTime(w.desiredAt),
        partySize: w.partySize,
        name: w.name,
        phone: w.phone,
        email: w.email,
        notes: w.notes,
        status: w.status,
        area: w.area?.name ?? null,
        createdAt: w.createdAt,
        // ¿Ya hay cupo para este grupo (p. ej. por una cancelación)?
        fitsNow: w.status === "WAITING" && areas.some((a) => (!w.areaId || a.id === w.areaId) && fits(a, w.desiredAt, w.partySize, bookings)),
      })),
    };
  }

  /** Reservas y personas por día del mes (para el calendario del panel). */
  async adminMonth(locationId: string, month: string) {
    const first = `${month}-01`;
    const [y, mo] = month.split("-").map(Number);
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const start = bogotaDayRange(first).start;
    const end = bogotaDayRange(`${month}-${String(days).padStart(2, "0")}`).end;
    const rows = await this.prisma.reservation.findMany({
      where: { locationId, startsAt: { gte: start, lt: end }, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
      select: { startsAt: true, partySize: true },
    });
    const out = new Map<string, { reservations: number; covers: number }>();
    for (let d = 1; d <= days; d++) out.set(`${month}-${String(d).padStart(2, "0")}`, { reservations: 0, covers: 0 });
    for (const r of rows) {
      const k = out.get(bogotaDate(r.startsAt));
      if (k) {
        k.reservations++;
        k.covers += r.partySize;
      }
    }
    return { month, days: [...out.entries()].map(([date, v]) => ({ date, ...v })) };
  }

  async adminSearch(q: string) {
    const list = await this.prisma.reservation.findMany({
      where: {
        OR: [
          { code: { contains: q.toUpperCase() } },
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q.toLowerCase() } },
          { phone: { contains: q.replace(/\D/g, "") || q } },
        ],
      },
      orderBy: { startsAt: "desc" },
      take: 30,
      include: { location: { select: { id: true, name: true } }, area: { select: { name: true } } },
    });
    return list.map((r) => ({
      id: r.id, code: r.code, date: bogotaDate(r.startsAt), time: bogotaTime(r.startsAt), partySize: r.partySize, name: r.name, phone: r.phone, email: r.email, status: r.status,
      locationId: r.location.id, location: r.location.name, area: r.area?.name ?? null,
    }));
  }

  /** Reserva tomada por teléfono o en la puerta. Con `force` se acepta aunque la zona esté llena. */
  async adminCreate(dto: AdminReservationDto) {
    const location = await this.prisma.location.findUnique({ where: { id: dto.locationId }, include: { areas: true } });
    if (!location) throw new NotFoundException("Sede no encontrada");
    const token = randomToken();
    const reservation = await this.prisma.$transaction(async (tx) => {
      const { startsAt, area } = await this.claimSlot(tx, location, { ...dto, area: null }, "es", undefined, { areaId: dto.areaId ?? null, force: dto.force, admin: true });
      return tx.reservation.create({
        data: {
          code: await this.newCode(tx),
          manageTokenHash: sha256(token),
          locationId: location.id,
          areaId: area?.id ?? null,
          startsAt,
          durationMin: durationFor(dto.partySize),
          partySize: dto.partySize,
          name: dto.name,
          email: dto.email ?? "",
          phone: dto.phone,
          occasion: dto.occasion ?? null,
          notes: dto.notes ?? null,
          locale: dto.locale ?? "es",
          status: dto.status ?? "CONFIRMED",
        },
        include: { location: true, area: true },
      });
    });
    if (reservation.email) void this.notify(reservation, "reservationConfirmed", token);
    return { id: reservation.id, code: reservation.code };
  }

  async adminUpdate(id: string, dto: AdminReservationUpdateDto) {
    const current = await this.prisma.reservation.findUnique({ where: { id }, include: { location: { include: { areas: true } }, area: true } });
    if (!current) throw new NotFoundException("Reserva no encontrada");
    const moving = dto.date !== undefined || dto.partySize !== undefined || dto.areaId !== undefined;
    const updated = await this.prisma.$transaction(async (tx) => {
      const data: Prisma.ReservationUncheckedUpdateInput = {};
      if (moving) {
        const date = dto.date ?? bogotaDate(current.startsAt);
        const time = dto.time ?? bogotaTime(current.startsAt);
        const partySize = dto.partySize ?? current.partySize;
        const areaId = dto.areaId !== undefined ? dto.areaId : current.areaId;
        const { startsAt, area } = await this.claimSlot(tx, current.location, { date, time, partySize, area: null }, "es", id, { areaId, force: dto.force, admin: true });
        Object.assign(data, { startsAt, partySize, durationMin: durationFor(partySize), areaId: area?.id ?? null });
        if (startsAt.getTime() !== current.startsAt.getTime()) data.reminderSentAt = null;
      }
      if (dto.notes !== undefined) data.notes = dto.notes;
      if (dto.status && dto.status !== current.status) {
        data.status = dto.status;
        data.cancelledAt = dto.status === "CANCELLED" ? new Date() : null;
      }
      return tx.reservation.update({ where: { id }, data, include: { location: true, area: true } });
    });
    if (dto.notify && updated.email) {
      if (dto.status === "CANCELLED" && current.status !== "CANCELLED") void this.notify(updated, "reservationCancelled", undefined, true);
      else if (moving) void this.notify(updated, "reservationChanged");
    }
    return { id: updated.id, status: updated.status, time: bogotaTime(updated.startsAt), date: bogotaDate(updated.startsAt) };
  }

  async adminAddWaitlist(dto: AdminWaitlistDto) {
    const hours = await this.hoursOn(dto.locationId, dto.date);
    const desiredAt = slotInstant(dto.date, dto.time, hours) ?? new Date(`${dto.date}T${dto.time}:00-05:00`);
    const e = await this.prisma.waitlistEntry.create({
      data: { locationId: dto.locationId, areaId: dto.areaId ?? null, desiredAt, partySize: dto.partySize, name: dto.name, phone: dto.phone, email: dto.email ?? null, notes: dto.notes ?? null },
    });
    return { id: e.id };
  }

  /** Cambia el estado; al pasar a «Avisado» se le envía el correo con el enlace para reservar. */
  async adminUpdateWaitlist(id: string, status: "WAITING" | "NOTIFIED" | "SEATED" | "CANCELLED") {
    const e = await this.prisma.waitlistEntry.findUnique({ where: { id }, include: { location: true } });
    if (!e) throw new NotFoundException("Registro no encontrado");
    const updated = await this.prisma.waitlistEntry.update({ where: { id }, data: { status } });
    let emailed = false;
    if (status === "NOTIFIED" && e.status !== "NOTIFIED" && e.email) {
      const lang = (e.locale as Lang) ?? "es";
      emailed = true;
      void this.mail.send(e.email, "waitlistTableReady", {
        locale: lang, name: e.name, date: longDate(bogotaDate(e.desiredAt), lang), time: bogotaTime(e.desiredAt), partySize: e.partySize, location: e.location.name, bookUrl: this.bookUrl(lang),
      });
    }
    return { id: updated.id, status: updated.status, emailed };
  }

  // ---------------------------------------------------------------- zonas del salón

  async createArea(locationId: string, dto: AreaDto) {
    if (!(await this.prisma.location.findUnique({ where: { id: locationId }, select: { id: true } }))) throw new NotFoundException("Sede no encontrada");
    try {
      return await this.prisma.diningArea.create({ data: { ...dto, locationId, sortOrder: dto.sortOrder ?? (await this.prisma.diningArea.count({ where: { locationId } })) } });
    } catch (e) {
      throw this.uniqueArea(e);
    }
  }

  async updateArea(id: string, dto: AreaDto) {
    if (!(await this.prisma.diningArea.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException("Zona no encontrada");
    try {
      return await this.prisma.diningArea.update({ where: { id }, data: dto });
    } catch (e) {
      throw this.uniqueArea(e);
    }
  }

  /** Una zona con reservas próximas no se borra (se desactiva) para no dejar mesas sin lugar. */
  async deleteArea(id: string) {
    const upcoming = await this.prisma.reservation.count({ where: { areaId: id, startsAt: { gte: new Date() }, status: { in: [...HOLDS_TABLE] } } });
    if (upcoming) throw new ConflictException(`La zona tiene ${upcoming} reserva(s) próximas: desactívala o muévelas antes de borrarla`);
    const { count } = await this.prisma.diningArea.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException("Zona no encontrada");
  }

  // ================================================================ internos

  /**
   * Verifica y aparta la franja dentro de la transacción. Un candado por sede y fecha evita que dos
   * personas se queden con el último cupo al mismo tiempo.
   */
  private async claimSlot(
    tx: Tx,
    location: LocationWithAreas,
    slot: { date: string; time: string; partySize: number; area?: string | null },
    lang: Lang,
    excludeId?: string,
    admin?: { areaId: string | null; force?: boolean; admin: true },
  ): Promise<{ startsAt: Date; area: DiningArea }> {
    await tx.$queryRaw`SELECT 1 AS ok FROM (SELECT pg_advisory_xact_lock(hashtext(${`reserva:${location.id}:${slot.date}`}))) AS l`;
    const hours = await this.hoursOn(location.id, slot.date, tx);
    const startsAt = slotInstant(slot.date, slot.time, hours);
    if (!startsAt) {
      if (!admin?.force) {
        throw new BadRequestException(hours.closed ? m(lang, "La sede está cerrada ese día", "The location is closed that day") : m(lang, "Esa hora está fuera del horario de reservas", "That time is outside booking hours"));
      }
    }
    const at = startsAt ?? new Date(`${slot.date}T${slot.time}:00-05:00`);
    if (!admin && at.getTime() < Date.now() + MIN_NOTICE_MIN * 60_000) {
      throw new BadRequestException(m(lang, `Las reservas en línea se hacen con al menos ${MIN_NOTICE_MIN} minutos de anticipación. Para hoy, llámanos o escríbenos.`, `Online bookings need at least ${MIN_NOTICE_MIN} minutes' notice. For today, call or message us.`));
    }
    const bookings = (await this.bookings(tx, location.id, slot.date)).filter((b) => b.id !== excludeId);
    const areas = location.areas.filter((a) => a.active || (admin && a.id === admin.areaId));

    let candidates: DiningArea[];
    if (admin) candidates = admin.areaId ? areas.filter((a) => a.id === admin.areaId) : areas;
    else if (slot.area) candidates = areas.filter((a) => a.slug === slot.area);
    else candidates = areas;
    if (!candidates.length) throw new BadRequestException(m(lang, "Zona no disponible", "Area not available"));

    // Sin zona preferida se usa la zona con cupo que quede más llena, para no fragmentar el salón.
    const fitting = candidates.filter((a) => fits({ ...a, active: true }, at, slot.partySize, bookings));
    if (fitting.length) return { startsAt: at, area: fitting[0] };
    if (admin?.force) return { startsAt: at, area: candidates[0] };
    if (candidates.every((a) => slot.partySize > a.maxPartySize)) {
      throw new BadRequestException(m(lang, "Para un grupo de ese tamaño escríbenos por WhatsApp y armamos la mesa", "For a group that size, message us on WhatsApp and we'll set up a table"));
    }
    throw new ConflictException(m(lang, "Esa hora se acaba de llenar. Elige otra o únete a la lista de espera.", "That time just filled up. Pick another or join the waitlist."));
  }

  /** Reservas que ocupan mesa alrededor del día (incluye la madrugada siguiente). */
  private async bookings(db: Tx | PrismaService, locationId: string, ymd: string): Promise<(Booking & { id: string })[]> {
    const { start, end } = bogotaDayRange(ymd);
    return db.reservation.findMany({
      where: { locationId, status: { in: [...HOLDS_TABLE] }, startsAt: { gte: new Date(start.getTime() - 4 * 3_600_000), lt: new Date(end.getTime() + 8 * 3_600_000) } },
      select: { id: true, areaId: true, startsAt: true, durationMin: true, partySize: true },
    });
  }

  private async hoursOn(locationId: string, ymd: string, db: Tx | PrismaService = this.prisma): Promise<DayHours> {
    const [rows, special] = await Promise.all([
      db.openingHours.findMany({ where: { locationId } }),
      db.specialDay.findUnique({ where: { locationId_date: { locationId, date: dateOnly(ymd) } } }),
    ]);
    return hoursFor(ymd, weekly(rows), special);
  }

  private async locationBySlug(slug: string, lang: Lang) {
    const l = await this.prisma.location.findFirst({ where: { slug, active: true }, include: { areas: { orderBy: { sortOrder: "asc" } } } });
    if (!l) throw new NotFoundException(m(lang, "Sede no encontrada", "Location not found"));
    return l;
  }

  private async ensureEnabled(lang: Lang) {
    const s = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { reservationsEnabled: true } });
    if (s && !s.reservationsEnabled) throw new BadRequestException(m(lang, "Las reservas en línea están desactivadas. Llámanos o escríbenos por WhatsApp.", "Online booking is turned off. Call us or message us on WhatsApp."));
  }

  private checkDateWindow(ymd: string, lang: Lang) {
    const today = bogotaDate();
    if (ymd < today) throw new BadRequestException(m(lang, "La fecha ya pasó", "That date has passed"));
    if (ymd > bogotaDate(new Date(), MAX_DAYS_AHEAD)) throw new BadRequestException(m(lang, `Se puede reservar hasta con ${MAX_DAYS_AHEAD} días de anticipación`, `You can book up to ${MAX_DAYS_AHEAD} days ahead`));
  }

  private async byToken(dto: ManageDto, lang: Lang): Promise<ReservationFull> {
    const r = await this.prisma.reservation.findUnique({ where: { code: dto.code }, include: { location: true, area: true } });
    // Misma respuesta si no existe o el token no coincide: no se revela qué códigos son reales.
    if (!r || !safeEqualHex(r.manageTokenHash, sha256(dto.token))) throw new NotFoundException(m(lang, "No encontramos la reserva. Revisa el enlace del correo.", "We couldn't find that booking. Check the link in your email."));
    return r;
  }

  private async ownedBy(userId: string, code: string, lang: Lang): Promise<ReservationFull> {
    const r = await this.prisma.reservation.findFirst({ where: { code: code.toUpperCase(), userId }, include: { location: true, area: true } });
    if (!r) throw new NotFoundException(m(lang, "No encontramos esa reserva en tu cuenta", "We couldn't find that booking in your account"));
    return r;
  }

  private ensureModifiable(r: Reservation, lang: Lang) {
    if (r.status === "CANCELLED") throw new BadRequestException(m(lang, "La reserva ya está cancelada", "The booking is already cancelled"));
    if (!(["PENDING", "CONFIRMED"] as ReservationStatus[]).includes(r.status) || r.startsAt <= new Date()) {
      throw new BadRequestException(m(lang, "Esta reserva ya no se puede cambiar en línea. Llámanos o escríbenos.", "This booking can no longer be changed online. Call or message us."));
    }
  }

  private async newCode(tx: Tx) {
    for (let i = 0; i < 8; i++) {
      const bytes = randomBytes(6);
      const code = "CL-" + [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
      if (!(await tx.reservation.findUnique({ where: { code }, select: { id: true } }))) return code;
    }
    throw new Error("No se pudo generar un código de reserva único");
  }

  private present(r: ReservationFull, lang: Lang) {
    const date = bogotaDate(r.startsAt);
    return {
      code: r.code,
      status: r.status,
      date,
      dateLabel: longDate(date, lang),
      time: bogotaTime(r.startsAt),
      startsAt: r.startsAt,
      durationMin: r.durationMin,
      partySize: r.partySize,
      area: r.area ? { slug: r.area.slug, name: tr(r.area.name, r.area.nameEn, lang) } : null,
      location: { slug: r.location.slug, name: r.location.name, address: r.location.address, city: r.location.city, phone: r.location.phone, whatsapp: r.location.whatsapp },
      name: r.name,
      email: r.email,
      phone: r.phone,
      occasion: r.occasion,
      notes: r.notes,
      canModify: (["PENDING", "CONFIRMED"] as ReservationStatus[]).includes(r.status) && r.startsAt > new Date(),
    };
  }

  private bookUrl(lang: Lang) {
    return this.cfg.webUrl + (lang === "en" ? "/en/reservations" : "/reservas");
  }

  private manageUrl(r: Reservation, token: string) {
    const base = this.cfg.webUrl + (r.locale === "en" ? "/en/reservations/manage" : "/reservas/gestionar");
    return `${base}?c=${encodeURIComponent(r.code)}&t=${encodeURIComponent(token)}`;
  }

  /**
   * Correo al cliente en su idioma. El enlace para gestionar lleva el token, que solo se conoce al
   * crear la reserva; en los demás correos se genera uno nuevo y se reemplaza el anterior.
   */
  private async notify(
    r: ReservationFull,
    template: "reservationConfirmed" | "reservationChanged" | "reservationReminder" | "reservationCancelled",
    token?: string,
    byRestaurant = false,
  ) {
    if (!r.email) return;
    const lang = (r.locale === "en" ? "en" : "es") as Lang;
    let t = token;
    if (!t && template !== "reservationCancelled") {
      t = randomToken();
      await this.prisma.reservation.update({ where: { id: r.id }, data: { manageTokenHash: sha256(t) } });
    }
    const settings = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { whatsapp: true } });
    const wa = r.location.whatsapp ?? settings?.whatsapp ?? null;
    const date = bogotaDate(r.startsAt);
    const vars: Omit<ReservationMail, "restaurant" | "webUrl"> = {
      locale: lang,
      name: r.name,
      code: r.code,
      date: longDate(date, lang),
      time: bogotaTime(r.startsAt),
      partySize: r.partySize,
      area: r.area ? tr(r.area.name, r.area.nameEn, lang) : null,
      location: r.location.name,
      address: `${r.location.address}, ${r.location.city}`,
      manageUrl: t ? this.manageUrl(r, t) : this.bookUrl(lang),
      whatsappUrl: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(lang === "en" ? `Hi! About my booking ${r.code}` : `¡Hola! Sobre mi reserva ${r.code}`)}` : null,
    };
    if (template === "reservationCancelled") await this.mail.send(r.email, template, { ...vars, byRestaurant });
    else await this.mail.send(r.email, template, vars);
  }

  private uniqueArea(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return new ConflictException("Ya existe una zona con ese identificador en la sede");
    return e;
  }
}
