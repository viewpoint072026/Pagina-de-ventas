import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type Location, type OpeningHours, type RestaurantSettings, type SpecialDay } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { HoursDto, LocationDto, SettingsDto, SpecialDayDto } from "../admin/dto";
import { bogotaDate, dateOnly, shiftsError, ymdOf, type Shift } from "./time";

export type Lang = "es" | "en";
/** Texto traducible: la versión en inglés o, si falta, la española. */
export const tr = (es: string, en: string | null | undefined, lang: Lang) => (lang === "en" && en ? en : es);

/** Tema visual del sitio para cada tipo de restaurante (apps/web/src/lib/themes.ts). */
export const THEME_OF = { CASUAL: "casual", GOURMET: "gourmet", RAPIDA: "rapida", CAFE: "cafe" } as const;

type LocationFull = Location & { hours: OpeningHours[]; specialDays: SpecialDay[] };

@Injectable()
export class RestaurantService {
  constructor(private readonly prisma: PrismaService) {}

  /** La fila única de configuración; se crea con los valores por defecto la primera vez. */
  settings(): Promise<RestaurantSettings> {
    return this.prisma.restaurantSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  }

  updateSettings(dto: SettingsDto) {
    // Guardar desde el panel convierte la configuración en real (deja de ser demo).
    return this.prisma.restaurantSettings.upsert({ where: { id: 1 }, create: { id: 1, ...dto }, update: { ...dto, isDemo: false } });
  }

  /**
   * Lo que el sitio público necesita para pintar encabezado, pie, tema y horario,
   * con los textos ya resueltos en el idioma pedido.
   */
  async site(lang: Lang) {
    const [s, locations] = await Promise.all([
      this.settings(),
      this.prisma.location.findMany({
        where: { active: true },
        orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
        include: { hours: true, specialDays: { where: { date: { gte: dateOnly(bogotaDate(new Date(), -1)) } }, orderBy: { date: "asc" }, take: 60 } },
      }),
    ]);
    const social = (
      [
        ["instagram", "Instagram", s.instagram],
        ["facebook", "Facebook", s.facebook],
        ["tiktok", "TikTok", s.tiktok],
      ] as const
    )
      .filter(([, , href]) => Boolean(href))
      .map(([key, label, href]) => ({ key, label, href: href! }));
    return {
      name: s.name,
      tagline: tr(s.tagline, s.taglineEn, lang),
      description: tr(s.description, s.descriptionEn, lang),
      cuisine: tr(s.cuisine, s.cuisineEn, lang),
      type: s.type,
      theme: THEME_OF[s.type],
      logoUrl: s.logoUrl,
      email: s.email,
      phone: s.phone,
      whatsapp: s.whatsapp,
      social,
      googleReviewsUrl: s.googleReviewsUrl,
      legalName: s.legalName,
      nit: s.nit,
      modules: {
        reservations: s.reservationsEnabled,
        delivery: s.deliveryEnabled,
        pickup: s.pickupEnabled,
        events: s.eventsEnabled,
        giftCards: s.giftCardsEnabled,
      },
      suggestedTipPercent: s.suggestedTipPercent,
      isDemo: s.isDemo,
      locations: locations.map((l) => this.presentLocation(l, lang)),
    };
  }

  private presentLocation(l: LocationFull, lang: Lang) {
    return {
      slug: l.slug,
      name: l.name,
      address: l.address,
      neighborhood: l.neighborhood,
      city: l.city,
      department: l.department,
      latitude: l.latitude,
      longitude: l.longitude,
      phone: l.phone,
      whatsapp: l.whatsapp,
      email: l.email,
      directions: l.directions ? tr(l.directions, l.directionsEn, lang) : null,
      parking: l.parking ? tr(l.parking, l.parkingEn, lang) : null,
      isMain: l.isMain,
      hours: weekly(l.hours),
      specialDays: l.specialDays.map((d) => ({
        date: ymdOf(d.date),
        closed: d.closed,
        open: d.open,
        close: d.close,
        note: d.note ? tr(d.note, d.noteEn, lang) : null,
      })),
    };
  }

  // ---------------------------------------------------------------- sedes (panel)

  locations() {
    return this.prisma.location.findMany({
      orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      include: { hours: true, _count: { select: { reservations: true, orders: true, areas: true, deliveryZones: true } } },
    }).then((list) => list.map(({ hours, ...l }) => ({ ...l, hours: weekly(hours) })));
  }

  async location(id: string) {
    const l = await this.prisma.location.findUnique({
      where: { id },
      include: {
        hours: true,
        specialDays: { where: { date: { gte: dateOnly(bogotaDate(new Date(), -30)) } }, orderBy: { date: "asc" } },
        areas: { orderBy: { sortOrder: "asc" } },
        deliveryZones: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!l) throw new NotFoundException("Sede no encontrada");
    const { hours, specialDays, ...rest } = l;
    return { ...rest, hours: weekly(hours), specialDays: specialDays.map((d) => ({ ...d, date: ymdOf(d.date) })) };
  }

  async createLocation(dto: LocationDto) {
    const first = (await this.prisma.location.count()) === 0;
    const isMain = dto.isMain || first;
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        if (isMain) await tx.location.updateMany({ where: { isMain: true }, data: { isMain: false } });
        return tx.location.create({ data: { ...dto, isMain, active: isMain ? true : dto.active } });
      });
      return this.location(created.id);
    } catch (e) {
      throw this.uniqueSlug(e);
    }
  }

  async updateLocation(id: string, dto: LocationDto) {
    const current = await this.prisma.location.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Sede no encontrada");
    if (current.isMain && !dto.isMain) {
      throw new BadRequestException("Debe haber una sede principal: marca otra sede como principal en lugar de quitarle la marca a esta");
    }
    if ((dto.isMain || current.isMain) && !dto.active) throw new BadRequestException("La sede principal no se puede desactivar");
    try {
      await this.prisma.$transaction(async (tx) => {
        if (dto.isMain && !current.isMain) await tx.location.updateMany({ where: { isMain: true }, data: { isMain: false } });
        await tx.location.update({ where: { id }, data: dto });
      });
    } catch (e) {
      throw this.uniqueSlug(e);
    }
    return this.location(id);
  }

  /** Solo se borra una sede sin reservas ni pedidos; si tiene historial, se desactiva. */
  async deleteLocation(id: string) {
    const l = await this.prisma.location.findUnique({ where: { id }, include: { _count: { select: { reservations: true, orders: true } } } });
    if (!l) throw new NotFoundException("Sede no encontrada");
    if (l.isMain) throw new BadRequestException("No se puede borrar la sede principal");
    if (l._count.reservations || l._count.orders) {
      throw new ConflictException("La sede tiene reservas o pedidos: desactívala en lugar de borrarla para conservar el historial");
    }
    await this.prisma.location.delete({ where: { id } });
  }

  /** Reemplaza el horario semanal completo de la sede. */
  async setHours(id: string, dto: HoursDto) {
    await this.ensureLocation(id);
    for (let d = 0; d < 7; d++) {
      const err = shiftsError(dto.shifts.filter((s) => s.dayOfWeek === d));
      if (err) throw new BadRequestException(`${DAY_NAMES[d]}: ${err}`);
    }
    await this.prisma.$transaction([
      this.prisma.openingHours.deleteMany({ where: { locationId: id } }),
      this.prisma.openingHours.createMany({ data: dto.shifts.map((s) => ({ locationId: id, dayOfWeek: s.dayOfWeek, open: s.open, close: s.close })) }),
    ]);
    return this.location(id);
  }

  /** Crea o reemplaza la fecha especial (una por sede y día). */
  async upsertSpecialDay(locationId: string, dto: SpecialDayDto) {
    await this.ensureLocation(locationId);
    if (!dto.closed) {
      const err = shiftsError([{ open: dto.open!, close: dto.close! }]);
      if (err) throw new BadRequestException(err);
    }
    if (dto.date < bogotaDate()) throw new BadRequestException("La fecha ya pasó");
    const data = {
      closed: dto.closed,
      open: dto.closed ? null : dto.open!,
      close: dto.closed ? null : dto.close!,
      note: dto.note ?? null,
      noteEn: dto.noteEn ?? null,
    };
    const date = dateOnly(dto.date);
    const d = await this.prisma.specialDay.upsert({
      where: { locationId_date: { locationId, date } },
      create: { locationId, date, ...data },
      update: data,
    });
    return { ...d, date: ymdOf(d.date) };
  }

  async deleteSpecialDay(id: string) {
    const { count } = await this.prisma.specialDay.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException("Fecha no encontrada");
  }

  private async ensureLocation(id: string) {
    if (!(await this.prisma.location.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException("Sede no encontrada");
  }

  private uniqueSlug(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return new ConflictException("Ya existe una sede con ese identificador");
    return e;
  }
}

const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** Filas de horario → [domingo…sábado] con los turnos de cada día ordenados. */
export function weekly(rows: Pick<OpeningHours, "dayOfWeek" | "open" | "close">[]): Shift[][] {
  const days: Shift[][] = [[], [], [], [], [], [], []];
  for (const r of rows) days[r.dayOfWeek]?.push({ open: r.open, close: r.close });
  for (const d of days) d.sort((a, b) => a.open.localeCompare(b.open));
  return days;
}
