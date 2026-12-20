import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { tr, type Lang } from "../restaurant/restaurant.service";
import type {
  AdminReviewQueryDto, AdminReviewUpdateDto, ContactDto, GalleryDto, MessageQueryDto, NewsletterDto, ReorderDto, ReviewCreateDto, ReviewListQueryDto, TeamDto,
} from "./dto";

/** Reseñas por página en /resenas. */
export const REVIEWS_PAGE_SIZE = 12;

export const CONTACT_SUBJECTS: Record<string, string> = {
  general: "Consulta general",
  reservas: "Reservas",
  pedidos: "Pedidos y domicilios",
  eventos: "Eventos y celebraciones",
  trabajo: "Trabaja con nosotros",
  proveedores: "Proveedores",
  prensa: "Prensa",
};

/**
 * Contenido de marca del sitio (tarea 7): inicio, nosotros, galería, reseñas, contacto y boletín,
 * más su administración en el panel (moderación de reseñas, galería, equipo, mensajes y suscriptores).
 */
@Injectable()
export class ContentService {
  private readonly logger = new Logger("Content");

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  // ------------------------------------------------------------------ público

  /**
   * Todo lo que necesita el inicio en una sola llamada. El sitio decide qué secciones pinta y en qué
   * orden según el tema (THEME_CONFIG.homeSections en la web).
   */
  async home(lang: Lang) {
    const now = new Date();
    const [dishOfMonth, popular, categories, tasting, reviews, events, gallery, team] = await Promise.all([
      this.prisma.dish.findFirst({ where: { isDishOfMonth: true, active: true }, include: { category: true }, orderBy: { updatedAt: "desc" } }),
      this.prisma.dish.findMany({ where: { active: true, category: { active: true } }, include: { category: true }, orderBy: [{ soldCount: "desc" }, { name: "asc" }], take: 6 }),
      this.prisma.menuCategory.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        take: 4,
        include: { dishes: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], take: 4, include: { category: true } } },
      }),
      this.prisma.tastingMenu.findFirst({ where: { active: true }, orderBy: { createdAt: "asc" }, include: { courses: { orderBy: { position: "asc" } } } }),
      this.reviewStats(),
      this.prisma.event.findMany({ where: { status: "PUBLISHED", endsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 3, include: { location: { select: { name: true } } } }),
      this.prisma.galleryImage.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 8 }),
      this.prisma.teamMember.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 3 }),
    ]);
    const featured = await this.prisma.review.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 6,
    });
    return {
      dishOfMonth: dishOfMonth ? this.presentDish(dishOfMonth, lang) : null,
      popular: popular.map((d) => this.presentDish(d, lang)),
      menuPreview: categories
        .filter((c) => c.dishes.length > 0)
        .map((c) => ({ slug: c.slug, name: tr(c.name, c.nameEn, lang), dishes: c.dishes.map((d) => this.presentDish(d, lang)) })),
      tasting: tasting
        ? {
            slug: tasting.slug,
            name: tr(tasting.name, tasting.nameEn, lang),
            description: tr(tasting.description, tasting.descriptionEn, lang),
            price: tasting.price,
            pairingPrice: tasting.pairingPrice,
            courses: tasting.courses.map((c) => ({ position: c.position, name: tr(c.name, c.nameEn, lang), description: tr(c.description, c.descriptionEn, lang), pairing: tr(c.pairing ?? "", c.pairingEn, lang) || null })),
          }
        : null,
      reviews: { ...reviews, items: featured.map((r) => this.presentReview(r)) },
      events: events.map((e) => ({
        slug: e.slug,
        title: tr(e.title, e.titleEn, lang),
        summary: tr(e.summary, e.summaryEn, lang),
        image: e.image,
        startsAt: e.startsAt.toISOString(),
        endsAt: e.endsAt.toISOString(),
        price: e.price,
        location: e.location?.name ?? null,
      })),
      gallery: gallery.map((g) => this.presentImage(g, lang)),
      team: team.map((m) => this.presentTeam(m, lang)),
    };
  }

  async team(lang: Lang) {
    const rows = await this.prisma.teamMember.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
    return rows.map((m) => this.presentTeam(m, lang));
  }

  async gallery(lang: Lang) {
    const rows = await this.prisma.galleryImage.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
    return rows.map((g) => this.presentImage(g, lang));
  }

  /** Promedio, total y reparto por estrellas de las reseñas aprobadas. */
  async reviewStats() {
    const groups = await this.prisma.review.groupBy({ by: ["rating"], where: { status: "APPROVED" }, _count: { _all: true } });
    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let count = 0;
    let sum = 0;
    for (const g of groups) {
      distribution[g.rating as 1 | 2 | 3 | 4 | 5] = g._count._all;
      count += g._count._all;
      sum += g.rating * g._count._all;
    }
    return { average: count ? Math.round((sum / count) * 10) / 10 : 0, count, distribution };
  }

  async reviews(q: ReviewListQueryDto) {
    const where: Prisma.ReviewWhereInput = { status: "APPROVED", ...(q.rating ? { rating: q.rating } : {}) };
    const page = q.page ?? 1;
    const [stats, total, rows] = await Promise.all([
      this.reviewStats(),
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * REVIEWS_PAGE_SIZE, take: REVIEWS_PAGE_SIZE }),
    ]);
    return { ...stats, total, page, pages: Math.max(1, Math.ceil(total / REVIEWS_PAGE_SIZE)), items: rows.map((r) => this.presentReview(r)) };
  }

  /** Reseña desde el sitio: siempre entra «por moderar»; nunca se publica sola. */
  async createReview(dto: ReviewCreateDto, userId?: string) {
    if (dto.website) return { status: "PENDING" as const };
    await this.prisma.review.create({
      data: { authorName: dto.authorName, rating: dto.rating, title: dto.title ?? null, body: dto.body, locale: dto.locale ?? "es", source: "SITE", status: "PENDING", userId: userId ?? null },
    });
    return { status: "PENDING" as const };
  }

  /** Mensaje del formulario de contacto: se guarda para el panel y se avisa por correo al restaurante. */
  async contact(dto: ContactDto) {
    if (dto.website) return { ok: true };
    const subject = CONTACT_SUBJECTS[dto.subject] ?? dto.subject;
    const msg = await this.prisma.contactMessage.create({
      data: { name: dto.name, email: dto.email, phone: dto.phone ?? null, subject, message: dto.message },
    });
    const settings = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { email: true } });
    const to = settings?.email ?? this.cfg.mail.replyTo ?? null;
    if (to) {
      void this.mail.send(to, "contactNotice", {
        locale: "es",
        name: dto.name,
        email: dto.email,
        phone: dto.phone ?? "",
        subject,
        message: dto.message,
        adminUrl: `${this.cfg.webUrl}/admin/mensajes`,
      });
    }
    this.logger.log(`Mensaje de contacto ${msg.id} (${subject})`);
    return { ok: true };
  }

  /** Suscripción al boletín. Idempotente: un correo ya suscrito responde igual (no revela quién está). */
  async subscribe(dto: NewsletterDto) {
    if (dto.website) return { ok: true };
    const locale = dto.locale ?? "es";
    const existing = await this.prisma.newsletterSubscriber.findUnique({ where: { email: dto.email } });
    if (!existing) {
      await this.prisma.newsletterSubscriber.create({ data: { email: dto.email, locale } }).catch((e) => {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      });
      void this.mail.send(dto.email, "newsletterWelcome", { locale });
    }
    return { ok: true };
  }

  // ------------------------------------------------------------------ panel: reseñas

  async adminReviews(q: AdminReviewQueryDto) {
    const [rows, counts] = await Promise.all([
      this.prisma.review.findMany({ where: q.status ? { status: q.status } : {}, orderBy: { createdAt: "desc" }, take: 300 }),
      this.prisma.review.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    const byStatus = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const c of counts) byStatus[c.status] = c._count._all;
    return { items: rows, counts: byStatus, stats: await this.reviewStats() };
  }

  async updateReview(id: string, dto: AdminReviewUpdateDto) {
    await this.ensure(this.prisma.review.findUnique({ where: { id } }), "Reseña no encontrada");
    const data: Prisma.ReviewUpdateInput = {};
    if (dto.status) data.status = dto.status;
    if (dto.featured !== undefined) data.featured = dto.featured;
    if (dto.reply !== undefined) data.reply = dto.reply;
    // Solo se destacan reseñas publicadas.
    if (dto.status && dto.status !== "APPROVED") data.featured = false;
    return this.prisma.review.update({ where: { id }, data });
  }

  async deleteReview(id: string) {
    await this.ensure(this.prisma.review.findUnique({ where: { id } }), "Reseña no encontrada");
    await this.prisma.review.delete({ where: { id } });
  }

  // ------------------------------------------------------------------ panel: galería

  adminGallery() {
    return this.prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  }

  async createImage(dto: GalleryDto) {
    const last = await this.prisma.galleryImage.aggregate({ _max: { sortOrder: true } });
    return this.prisma.galleryImage.create({ data: { ...dto, altEn: dto.altEn ?? null, active: dto.active ?? true, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  }

  async updateImage(id: string, dto: GalleryDto) {
    await this.ensure(this.prisma.galleryImage.findUnique({ where: { id } }), "Foto no encontrada");
    return this.prisma.galleryImage.update({ where: { id }, data: { ...dto, altEn: dto.altEn ?? null, isDemo: false } });
  }

  async deleteImage(id: string) {
    await this.ensure(this.prisma.galleryImage.findUnique({ where: { id } }), "Foto no encontrada");
    await this.prisma.galleryImage.delete({ where: { id } });
  }

  async reorderGallery(dto: ReorderDto) {
    await this.prisma.$transaction(dto.ids.map((id, i) => this.prisma.galleryImage.updateMany({ where: { id }, data: { sortOrder: i } })));
    return this.adminGallery();
  }

  // ------------------------------------------------------------------ panel: equipo

  adminTeam() {
    return this.prisma.teamMember.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  }

  async createTeam(dto: TeamDto) {
    const last = await this.prisma.teamMember.aggregate({ _max: { sortOrder: true } });
    return this.prisma.teamMember.create({ data: { ...this.teamData(dto), sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  }

  async updateTeam(id: string, dto: TeamDto) {
    await this.ensure(this.prisma.teamMember.findUnique({ where: { id } }), "Persona no encontrada");
    return this.prisma.teamMember.update({ where: { id }, data: { ...this.teamData(dto), isDemo: false } });
  }

  async deleteTeam(id: string) {
    await this.ensure(this.prisma.teamMember.findUnique({ where: { id } }), "Persona no encontrada");
    await this.prisma.teamMember.delete({ where: { id } });
  }

  async reorderTeam(dto: ReorderDto) {
    await this.prisma.$transaction(dto.ids.map((id, i) => this.prisma.teamMember.updateMany({ where: { id }, data: { sortOrder: i } })));
    return this.adminTeam();
  }

  // ------------------------------------------------------------------ panel: mensajes y boletín

  async messages(q: MessageQueryDto) {
    const filter = q.filter ?? "pending";
    const where: Prisma.ContactMessageWhereInput = filter === "all" ? {} : { handled: filter === "handled" };
    const [items, pending] = await Promise.all([
      this.prisma.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 }),
      this.prisma.contactMessage.count({ where: { handled: false } }),
    ]);
    return { items, pending };
  }

  async updateMessage(id: string, handled: boolean) {
    await this.ensure(this.prisma.contactMessage.findUnique({ where: { id } }), "Mensaje no encontrado");
    return this.prisma.contactMessage.update({ where: { id }, data: { handled } });
  }

  async deleteMessage(id: string) {
    await this.ensure(this.prisma.contactMessage.findUnique({ where: { id } }), "Mensaje no encontrado");
    await this.prisma.contactMessage.delete({ where: { id } });
  }

  subscribers() {
    return this.prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" } });
  }

  /** CSV para importar en la herramienta de correo masivo (Mailchimp, Brevo…). */
  async subscribersCsv() {
    const rows = await this.subscribers();
    const lines = rows.map((r) => [r.email, r.locale, r.createdAt.toISOString()].map(csvCell).join(","));
    return ["email,idioma,fecha", ...lines].join("\n") + "\n";
  }

  async deleteSubscriber(id: string) {
    await this.ensure(this.prisma.newsletterSubscriber.findUnique({ where: { id } }), "Suscriptor no encontrado");
    await this.prisma.newsletterSubscriber.delete({ where: { id } });
  }

  // ------------------------------------------------------------------ utilidades

  private async ensure<T>(p: Promise<T | null>, message: string): Promise<T> {
    const v = await p;
    if (!v) throw new NotFoundException(message);
    return v;
  }

  private teamData(dto: TeamDto) {
    return { name: dto.name, role: dto.role, roleEn: dto.roleEn ?? null, bio: dto.bio, bioEn: dto.bioEn ?? null, photo: dto.photo ?? null, active: dto.active ?? true };
  }

  private presentDish(
    d: { slug: string; name: string; nameEn: string | null; description: string; descriptionEn: string | null; price: number; image: string | null; tags: string[]; soldOutUntil: Date | null; category: { slug: string; name: string; nameEn: string | null } },
    lang: Lang,
  ) {
    return {
      slug: d.slug,
      name: tr(d.name, d.nameEn, lang),
      description: tr(d.description, d.descriptionEn, lang),
      price: d.price,
      image: d.image,
      tags: d.tags,
      soldOut: Boolean(d.soldOutUntil && d.soldOutUntil > new Date()),
      category: { slug: d.category.slug, name: tr(d.category.name, d.category.nameEn, lang) },
    };
  }

  private presentReview(r: { id: string; authorName: string; rating: number; title: string | null; body: string; locale: string; source: string; reply: string | null; createdAt: Date }) {
    return { id: r.id, authorName: r.authorName, rating: r.rating, title: r.title, body: r.body, locale: r.locale, source: r.source, reply: r.reply, createdAt: r.createdAt.toISOString() };
  }

  private presentImage(g: { id: string; url: string; alt: string; altEn: string | null; category: string }, lang: Lang) {
    return { id: g.id, url: g.url, alt: tr(g.alt, g.altEn, lang), category: g.category };
  }

  private presentTeam(m: { id: string; name: string; role: string; roleEn: string | null; bio: string; bioEn: string | null; photo: string | null }, lang: Lang) {
    return { id: m.id, name: m.name, role: tr(m.role, m.roleEn, lang), bio: tr(m.bio, m.bioEn, lang), photo: m.photo };
  }
}

/** Celda CSV segura: comillas escapadas y sin fórmulas (=, +, -, @) para hojas de cálculo. */
export function csvCell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
