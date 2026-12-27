import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Coupon, DeliveryZone, Location, MealService, OrderType } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { formatCop } from "../common/money";
import { normalize } from "../common/text";
import { GiftCardsService } from "../gift-cards/gift-cards.service";
import { currentService, effectiveServices } from "../menu/services";
import { PaymentsService } from "../payments/payments.service";
import { PrismaService } from "../prisma/prisma.service";
import { hoursFor } from "../reservations/availability";
import { tr, weekly, type Lang } from "../restaurant/restaurant.service";
import { bogotaDate, dateOnly, ymdOf } from "../restaurant/time";
import type { CreateOrderDto, QuoteDto, SlotsQueryDto } from "./dto";
import { couponDiscount, couponIssue, deliveryFeeFor, pickModifiers, tipFor, type PickedModifier } from "./pricing";
import { DAYS_AHEAD, orderSlots, PICKUP_MINUTES, type OrderSlots } from "./schedule";

/** Mensajes en el idioma del cliente. */
export const m = (lang: Lang, es: string, en: string) => (lang === "en" ? en : es);

/** Lo que impide confirmar el pedido. `line` es la posición del plato afectado. */
export type Problem = { code: "module" | "schedule" | "zone" | "minOrder" | "dish" | "options" | "service" | "coupon" | "giftCard"; message: string; line?: number };

export type QuoteLine = {
  dishId: string | null;
  slug: string;
  name: string;
  nameEn: string | null;
  image: string | null;
  modifiers: PickedModifier[];
  notes: string | null;
  unitPrice: number;
  quantity: number;
  total: number;
};

export type Quote = {
  location: Location;
  zone: DeliveryZone | null;
  type: OrderType;
  lines: QuoteLine[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  tip: number;
  total: number;
  coupon: Coupon | null;
  giftCard: { code: string; masked: string; balance: number; amount: number } | null;
  due: number;
  scheduledFor: Date | null;
  leadMinutes: number;
  problems: Problem[];
};

const SERVICE_NAME: Record<MealService, [string, string]> = { CAFE: ["el desayuno", "breakfast"], ALMUERZO: ["el almuerzo", "lunch"], CENA: ["la cena", "dinner"] };

@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly giftCards: GiftCardsService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  private async modules() {
    const s = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { deliveryEnabled: true, pickupEnabled: true, giftCardsEnabled: true, suggestedTipPercent: true } });
    return { delivery: s?.deliveryEnabled ?? true, pickup: s?.pickupEnabled ?? true, giftCards: s?.giftCardsEnabled ?? true, tipPercent: s?.suggestedTipPercent ?? 10 };
  }

  /** Sedes, zonas, propina sugerida y medios de pago para la página de pedidos. */
  async options() {
    const [mod, locations] = await Promise.all([
      this.modules(),
      this.prisma.location.findMany({
        where: { active: true },
        orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
        include: { deliveryZones: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] } },
      }),
    ]);
    return {
      delivery: mod.delivery,
      pickup: mod.pickup,
      giftCards: mod.giftCards,
      suggestedTipPercent: mod.tipPercent,
      pickupMinutes: PICKUP_MINUTES,
      paymentMethods: this.methods(0),
      locations: locations.map((l) => ({
        slug: l.slug,
        name: l.name,
        address: l.address,
        neighborhood: l.neighborhood,
        city: l.city,
        whatsapp: l.whatsapp,
        zones: mod.delivery ? l.deliveryZones.map((z) => ({ id: z.id, name: z.name, neighborhoods: z.neighborhoods, fee: z.fee, minOrder: z.minOrder, freeFrom: z.freeFrom, etaMinutes: z.etaMinutes })) : [],
      })),
    };
  }

  /** Medios de pago para un valor por cobrar. «Contra entrega» tiene su propio tope. */
  methods(due: number) {
    const online = this.payments.methods();
    const { enabled, maxTotal } = this.cfg.payments.cod;
    return enabled ? [...online, { method: "COD" as const, label: "Contra entrega", description: "Efectivo o datáfono al recibir", online: false, available: due <= maxTotal, maxTotal }] : online;
  }

  private async slotsFor(locationId: string, lead: number, now: Date): Promise<OrderSlots> {
    const [hours, special] = await Promise.all([
      this.prisma.openingHours.findMany({ where: { locationId } }),
      this.prisma.specialDay.findMany({ where: { locationId, date: { gte: dateOnly(bogotaDate(now, -1)), lte: dateOnly(bogotaDate(now, DAYS_AHEAD)) } } }),
    ]);
    const week = weekly(hours);
    const byDate = new Map(special.map((d) => [ymdOf(d.date), d]));
    return orderSlots((ymd) => hoursFor(ymd, week, byDate.get(ymd)), lead, now);
  }

  async slots(q: SlotsQueryDto) {
    const location = await this.prisma.location.findFirst({ where: { slug: q.location, active: true } });
    if (!location) throw new NotFoundException("Sede no encontrada");
    const zone = q.zoneId ? await this.prisma.deliveryZone.findFirst({ where: { id: q.zoneId, locationId: location.id, active: true } }) : null;
    return this.slotsFor(location.id, q.type === "DELIVERY" ? (zone?.etaMinutes ?? 45) : PICKUP_MINUTES, new Date());
  }

  /** Calcula el pedido con los datos de la base. No falla por problemas del pedido: los devuelve en `problems`. */
  async compute(dto: QuoteDto, now = new Date()): Promise<Quote> {
    const lang = dto.locale ?? "es";
    const problems: Problem[] = [];
    const [mod, location] = await Promise.all([this.modules(), this.prisma.location.findFirst({ where: { slug: dto.location, active: true } })]);
    if (!location) throw new NotFoundException(m(lang, "Esa sede no está disponible", "That location is not available"));
    if (dto.type === "DELIVERY" ? !mod.delivery : !mod.pickup) {
      problems.push({ code: "module", message: dto.type === "DELIVERY" ? m(lang, "Por ahora no tenemos domicilios", "Delivery is unavailable right now") : m(lang, "Por ahora no recibimos pedidos para recoger", "Pickup is unavailable right now") });
    }

    const zone = dto.type === "DELIVERY" && dto.zoneId ? await this.prisma.deliveryZone.findFirst({ where: { id: dto.zoneId, locationId: location.id, active: true } }) : null;
    if (dto.type === "DELIVERY" && !zone) problems.push({ code: "zone", message: m(lang, "Elige tu barrio para calcular el domicilio", "Choose your neighborhood to see the delivery fee") });

    // ¿Para cuándo?
    const leadMinutes = dto.type === "DELIVERY" ? (zone?.etaMinutes ?? 45) : PICKUP_MINUTES;
    const slots = await this.slotsFor(location.id, leadMinutes, now);
    let scheduledFor: Date | null = null;
    if (dto.scheduledFor) {
      const wanted = new Date(dto.scheduledFor);
      scheduledFor = wanted;
      if (!slots.days.some((d) => d.slots.some((s) => s.at === wanted.toISOString()))) {
        problems.push({ code: "schedule", message: m(lang, "Esa hora ya no está disponible: elige otra", "That time is no longer available: choose another one") });
      }
    } else if (!slots.asap) {
      problems.push({ code: "schedule", message: m(lang, "La cocina está cerrada ahora: programa tu pedido", "The kitchen is closed right now: schedule your order") });
    }
    const servedAt = scheduledFor ?? now;

    const lines = await this.lines(dto, location, servedAt, lang, problems);
    const subtotal = lines.reduce((n, l) => n + l.total, 0);
    if (zone && subtotal < zone.minOrder) {
      problems.push({ code: "minOrder", message: m(lang, `El pedido mínimo para ${zone.name} es ${formatCop(zone.minOrder)}`, `The minimum order for ${zone.name} is ${formatCop(zone.minOrder)}`) });
    }

    const deliveryFee = zone ? deliveryFeeFor(zone, subtotal) : 0;
    let coupon: Coupon | null = null;
    if (dto.coupon) {
      const found = await this.prisma.coupon.findUnique({ where: { code: dto.coupon } });
      const issue = found ? couponIssue(found, dto.type, subtotal, now) : "inactive";
      if (found && !issue) coupon = found;
      else problems.push({ code: "coupon", message: this.couponMessage(issue!, found, lang) });
    }
    const discount = coupon ? couponDiscount(coupon, subtotal, deliveryFee) : 0;
    const tip = tipFor(subtotal, dto);
    const total = subtotal + deliveryFee - discount + tip;

    let giftCard: Quote["giftCard"] = null;
    if (dto.giftCard) {
      const card = mod.giftCards ? await this.giftCards.usable(dto.giftCard) : null;
      if (card) giftCard = { ...card, amount: Math.min(card.balance, total) };
      else problems.push({ code: "giftCard", message: m(lang, "Esa tarjeta de regalo no existe, venció o no tiene saldo", "That gift card doesn't exist, has expired or has no balance") });
    }

    return {
      location, zone, type: dto.type, lines, subtotal, deliveryFee, discount, tip, total, coupon, giftCard,
      due: total - (giftCard?.amount ?? 0), scheduledFor, leadMinutes, problems,
    };
  }

  private async lines(dto: QuoteDto, location: Location, servedAt: Date, lang: Lang, problems: Problem[]): Promise<QuoteLine[]> {
    const dishes = await this.prisma.dish.findMany({
      where: { slug: { in: dto.items.map((i) => i.dish) } },
      include: { category: true, locations: true, modifierGroups: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } } },
    });
    const bySlug = new Map(dishes.map((d) => [d.slug, d]));
    const service = currentService(servedAt);
    return dto.items.map((item, line) => {
      const d = bySlug.get(item.dish);
      const at = d?.locations.find((l) => l.locationId === location.id);
      if (!d || !d.active || !d.category.active) {
        problems.push({ code: "dish", line, message: m(lang, "Este plato ya no está en la carta", "This dish is no longer on the menu") });
        return { dishId: null, slug: item.dish, name: d?.name ?? item.dish, nameEn: d?.nameEn ?? null, image: d?.image ?? null, modifiers: [], notes: item.notes ?? null, unitPrice: 0, quantity: item.quantity, total: 0 };
      }
      const name = tr(d.name, d.nameEn, lang);
      if (d.locations.length && !at) problems.push({ code: "dish", line, message: m(lang, `${name} no se vende en ${location.name}`, `${name} isn't sold at ${location.name}`) });
      else if (d.soldOutUntil && d.soldOutUntil > servedAt) problems.push({ code: "dish", line, message: m(lang, `${name} está agotado hoy`, `${name} is sold out today`) });
      const services = effectiveServices(d.services, d.category.services);
      if (services.length && !services.includes(service)) {
        const list = services.map((s) => SERVICE_NAME[s][lang === "en" ? 1 : 0]).join(m(lang, " y ", " and "));
        problems.push({ code: "service", line, message: m(lang, `${name} solo se sirve en ${list}: programa el pedido o quítalo`, `${name} is only served at ${list}: schedule the order or remove it`) });
      }
      const picked = pickModifiers(d.modifierGroups, item.options);
      if (picked.invalid) problems.push({ code: "options", line, message: m(lang, `Vuelve a elegir las opciones de ${name}`, `Choose the options for ${name} again`) });
      const unitPrice = (at?.price ?? d.price) + picked.extra;
      return { dishId: d.id, slug: d.slug, name: d.name, nameEn: d.nameEn, image: d.image, modifiers: picked.modifiers, notes: item.notes ?? null, unitPrice, quantity: item.quantity, total: unitPrice * item.quantity };
    });
  }

  private couponMessage(issue: string, c: Coupon | null, lang: Lang) {
    if (issue === "min") return m(lang, `El cupón aplica desde ${formatCop(c!.minSubtotal)} en platos`, `This code needs at least ${formatCop(c!.minSubtotal)} in dishes`);
    if (issue === "type") {
      const delivery = c!.orderType === "DELIVERY" || c!.type === "FREE_DELIVERY";
      return delivery ? m(lang, "El cupón solo aplica para domicilios", "This code is only for delivery") : m(lang, "El cupón solo aplica para recoger en la sede", "This code is only for pickup");
    }
    if (issue === "used") return m(lang, "El cupón ya se agotó", "This code has run out");
    return m(lang, "El cupón no existe o ya venció", "This code doesn't exist or has expired");
  }

  /** Cotización para el sitio, con los textos en el idioma del cliente. */
  async quote(dto: QuoteDto) {
    const lang = dto.locale ?? "es";
    const q = await this.compute(dto);
    return {
      lines: q.lines.map((l) => ({
        slug: l.slug,
        name: tr(l.name, l.nameEn, lang),
        image: l.image,
        options: l.modifiers.map((o) => tr(o.option, o.optionEn, lang)),
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        total: l.total,
      })),
      subtotal: q.subtotal,
      deliveryFee: q.type === "DELIVERY" && !q.zone ? null : q.deliveryFee,
      /** Lo que falta para el domicilio gratis. */
      freeDeliveryIn: q.zone?.freeFrom != null && q.subtotal < q.zone.freeFrom ? q.zone.freeFrom - q.subtotal : null,
      discount: q.discount,
      coupon: q.coupon?.code ?? null,
      firstOrderOnly: q.coupon?.firstOrderOnly ?? false,
      tip: q.tip,
      total: q.total,
      giftCard: q.giftCard ? { code: q.giftCard.masked, balance: q.giftCard.balance, amount: q.giftCard.amount } : null,
      due: q.due,
      paymentMethods: this.methods(q.due),
      problems: q.problems,
    };
  }

  /** El barrio debe ser de la zona: así nadie paga un domicilio más barato del que le toca. */
  assertNeighborhood(zone: DeliveryZone, dto: CreateOrderDto, lang: Lang) {
    if (!zone.neighborhoods.length) return;
    const wanted = normalize(dto.neighborhood ?? "");
    if (!zone.neighborhoods.some((n) => normalize(n) === wanted)) throw new BadRequestException(m(lang, "Ese barrio no pertenece a la zona elegida", "That neighborhood isn't in the chosen area"));
  }
}
