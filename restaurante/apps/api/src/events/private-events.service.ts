import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { CONFIG, type AppConfig } from "../config";
import { formatCop } from "../common/money";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { bogotaDate, dateOnly, formatDate, ymdOf } from "../restaurant/time";
import type { PrivateEventDto, PrivateEventListDto, PrivateEventUpdateDto } from "./dto";

const TYPE_EN: Record<string, string> = {
  Cumpleaños: "Birthday",
  "Evento empresarial": "Corporate event",
  Aniversario: "Anniversary",
  "Matrimonio o compromiso": "Wedding or engagement",
  Grado: "Graduation",
  "Cena privada": "Private dinner",
  Otro: "Event",
};

/** Solicitudes de eventos privados (cumpleaños, empresas…): formulario público y seguimiento en el panel. */
@Injectable()
export class PrivateEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  async create(dto: PrivateEventDto) {
    const settings = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { eventsEnabled: true, email: true } });
    if (settings && !settings.eventsEnabled) throw new NotFoundException("Los eventos no están disponibles");
    // Al menos con 2 días de anticipación y máximo un año.
    if (dto.date < bogotaDate(new Date(), 2)) throw new BadRequestException("Para organizarlo bien necesitamos al menos 2 días de anticipación");
    if (dto.date > bogotaDate(new Date(), 366)) throw new BadRequestException("Recibimos solicitudes hasta con un año de anticipación");
    let location: { id: string; name: string } | null = null;
    if (dto.locationSlug) {
      location = await this.prisma.location.findFirst({ where: { slug: dto.locationSlug, active: true }, select: { id: true, name: true } });
      if (!location) throw new BadRequestException("La sede no existe");
    }
    const { acceptTerms: _a, date, locale = "es", locationSlug: _l, ...data } = dto;
    const req = await this.prisma.privateEventRequest.create({ data: { ...data, locationId: location?.id ?? null, date: dateOnly(date), locale } });
    const when = formatDate(new Date(`${date}T12:00:00-05:00`), locale);
    void this.mail.send(req.email, "privateEventReceived", {
      locale,
      name: req.name.split(" ")[0],
      eventType: locale === "en" ? TYPE_EN[req.eventType] ?? req.eventType : req.eventType,
      date: when,
      guests: req.guests,
    });
    if (settings?.email) {
      void this.mail.send(settings.email, "privateEventNotify", {
        locale: "es",
        name: req.name,
        email: req.email,
        phone: req.phone,
        company: req.company ?? "—",
        eventType: req.eventType,
        date: formatDate(new Date(`${date}T12:00:00-05:00`), "es"),
        guests: req.guests,
        budget: req.budget ? formatCop(req.budget) : "—",
        location: location?.name ?? "Sin preferencia",
        message: req.message ?? "—",
        adminUrl: `${this.cfg.webUrl}/admin/eventos-privados`,
      });
    }
    return { id: req.id, status: req.status };
  }

  async list(q: PrivateEventListDto) {
    const [rows, counts] = await Promise.all([
      this.prisma.privateEventRequest.findMany({
        where: q.status ? { status: q.status } : {},
        orderBy: [{ createdAt: "desc" }],
        include: { location: { select: { name: true } } },
        take: 200,
      }),
      this.prisma.privateEventRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return {
      items: rows.map((r) => ({ ...r, date: ymdOf(r.date) })),
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    };
  }

  async update(id: string, dto: PrivateEventUpdateDto) {
    const r = await this.prisma.privateEventRequest.findUnique({ where: { id } });
    if (!r) throw new NotFoundException("Solicitud no encontrada");
    const updated = await this.prisma.privateEventRequest.update({ where: { id }, data: dto, include: { location: { select: { name: true } } } });
    return { ...updated, date: ymdOf(updated.date) };
  }
}
