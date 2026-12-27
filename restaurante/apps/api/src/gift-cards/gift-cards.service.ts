import { BadGatewayException, BadRequestException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Prisma, type GiftCard, type PaymentMethod } from "@prisma/client";
import { CONFIG, type AppConfig } from "../config";
import { randomToken, readableCode, signedToken, verifySignedToken } from "../common/crypto";
import { formatCop } from "../common/money";
import { MailService } from "../mail/mail.service";
import { PaymentsService } from "../payments/payments.service";
import type { Charge, PaymentAction, PaymentUpdate } from "../payments/providers/provider";
import { PrismaService } from "../prisma/prisma.service";
import { bogotaDate, bogotaDayRange, formatDate } from "../restaurant/time";
import { GIFT_AMOUNTS, GIFT_MAX, GIFT_MIN, type GiftCardIssueDto, type GiftCardListDto, type GiftCardPurchaseDto, type GiftCardRedeemDto } from "./dto";

/** Prefijo de las referencias de pago de tarjetas de regalo. */
export const GIFT_REF = "GC-";
/** Vigencia: un año desde la activación (la SIC exige mínimo un año, Circular Única 2.18.3.2). */
const VALID_DAYS = 365;

/** CL-XXXX-XXXX-XXXX: 12 caracteres legibles (≈60 bits), imposible de adivinar. */
const newCode = () => {
  const c = readableCode(12);
  return `CL-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
};
/** Acepta el código con o sin guiones ni espacios. */
const normalizeCode = (raw: string) => {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^CL/, "");
  return c.length === 12 ? `CL-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}` : null;
};
const mask = (code: string) => `${code.slice(0, 3)}••••-••••-${code.slice(-4)}`;

@Injectable()
export class GiftCardsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("GiftCards");
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  onModuleInit() {
    this.payments.registerTarget({ prefix: GIFT_REF, apply: (m, u, s) => this.applyPaymentUpdate(m, u, s) });
    // Envíos programados: se revisan cada 10 minutos (no hace falta un servicio de colas).
    if (this.cfg.env !== "test") {
      this.timer = setInterval(() => void this.deliverScheduled().catch((e) => this.logger.error((e as Error).message)), 10 * 60_000);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async assertEnabled() {
    const s = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { giftCardsEnabled: true } });
    if (s && !s.giftCardsEnabled) throw new NotFoundException("Las tarjetas de regalo no están disponibles");
  }

  private async restaurantName() {
    const s = await this.prisma.restaurantSettings.findUnique({ where: { id: 1 }, select: { name: true } });
    return s?.name ?? this.cfg.restaurantName;
  }

  // ------------------------------------------------------------ público

  async options() {
    await this.assertEnabled();
    return { amounts: GIFT_AMOUNTS, min: GIFT_MIN, max: GIFT_MAX, validDays: VALID_DAYS, paymentMethods: this.payments.methods() };
  }

  async purchase(dto: GiftCardPurchaseDto) {
    await this.assertEnabled();
    const provider = this.payments.get(dto.method as PaymentMethod);
    if (!provider || provider.method === "COD" || !provider.configured()) throw new BadRequestException("Ese medio de pago no está disponible");
    let sendAt: Date | null = null;
    if (dto.sendDate) {
      const today = bogotaDate();
      if (dto.sendDate < today) throw new BadRequestException("La fecha de envío ya pasó");
      if (dto.sendDate > bogotaDate(new Date(), 90)) throw new BadRequestException("Puedes programar el envío hasta con 90 días de anticipación");
      if (!dto.recipientEmail) throw new BadRequestException("Para programar el envío escribe el correo de quien recibe");
      // Se envía a las 8:00 a. m. de ese día (hoy = apenas se pague).
      sendAt = dto.sendDate === today ? null : new Date(bogotaDayRange(dto.sendDate).start.getTime() + 8 * 3_600_000);
    }
    let card: GiftCard | undefined;
    for (let attempt = 0; !card; attempt++) {
      try {
        card = await this.prisma.giftCard.create({
          data: {
            code: newCode(),
            initialAmount: dto.amount,
            balance: 0,
            purchaserName: dto.purchaserName,
            purchaserEmail: dto.purchaserEmail,
            recipientName: dto.recipientName,
            recipientEmail: dto.recipientEmail ?? null,
            message: dto.message ?? null,
            status: "PENDING_PAYMENT",
            paymentMethod: provider.method,
            paymentReference: `${GIFT_REF}${randomToken(12)}`,
            sendAt,
            locale: dto.locale ?? "es",
          },
        });
      } catch (e) {
        if (attempt < 3 && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
        throw e;
      }
    }
    const token = signedToken(this.cfg.accessSecret, "gift-card", card.id);
    let action: PaymentAction;
    try {
      const name = await this.restaurantName();
      const path = `${card.locale === "en" ? "/en/gift-cards/result" : "/tarjetas-regalo/resultado"}?compra=${card.id}&token=${encodeURIComponent(token)}`;
      action = await provider.createCheckout(this.charge(card, name), this.payments.context(path, provider.method, name));
    } catch (e) {
      this.logger.error(`No se pudo iniciar el pago de la tarjeta ${card.id}: ${(e as Error).message}`);
      await this.prisma.giftCard.update({ where: { id: card.id }, data: { status: "CANCELLED" } });
      throw new BadGatewayException("La pasarela de pago no respondió. Inténtalo de nuevo o elige otro medio de pago.");
    }
    return { id: card.id, token, action };
  }

  private charge(card: GiftCard, restaurant: string): Charge {
    return {
      reference: card.paymentReference!,
      amount: card.initialAmount,
      description: `${restaurant} · Tarjeta de regalo para ${card.recipientName}`,
      email: card.purchaserEmail,
      fullName: card.purchaserName,
      expiresAt: new Date(card.createdAt.getTime() + 24 * 3_600_000),
      providerTransactionId: card.providerTransactionId,
    };
  }

  /** Estado de la compra (al volver de la pasarela). */
  async purchaseStatus(id: string, token: string, tx?: string) {
    let card = await this.prisma.giftCard.findUnique({ where: { id } });
    if (!card || !verifySignedToken(this.cfg.accessSecret, "gift-card", card.id, token)) throw new NotFoundException("Compra no encontrada");
    if (card.status === "PENDING_PAYMENT" && card.paymentMethod) {
      const provider = this.payments.get(card.paymentMethod);
      if (provider?.fetchStatus) {
        const update = await provider.fetchStatus(this.charge(card, ""), tx).catch(() => null);
        if (update) {
          await this.applyPaymentUpdate(card.paymentMethod, update, "return");
          card = (await this.prisma.giftCard.findUnique({ where: { id } }))!;
        }
      }
    }
    return {
      id: card.id,
      status: card.status,
      amount: card.initialAmount,
      recipientName: card.recipientName,
      recipientEmail: card.recipientEmail,
      purchaserEmail: card.purchaserEmail,
      sendAt: card.sendAt?.toISOString() ?? null,
      deliveredAt: card.deliveredAt?.toISOString() ?? null,
      expiresAt: card.expiresAt?.toISOString() ?? null,
      // Quien compró ve el código una vez activa (tiene el enlace privado).
      code: card.status === "ACTIVE" || card.status === "REDEEMED" ? card.code : null,
    };
  }

  /** Consulta pública de saldo con el código. */
  async balance(rawCode: string) {
    await this.assertEnabled();
    const code = normalizeCode(rawCode);
    const card = code ? await this.prisma.giftCard.findUnique({ where: { code } }) : null;
    if (!card || (card.status !== "ACTIVE" && card.status !== "REDEEMED")) throw new NotFoundException("No encontramos una tarjeta activa con ese código");
    const expired = Boolean(card.expiresAt && card.expiresAt <= new Date());
    return { code: mask(card.code), balance: card.balance, initialAmount: card.initialAmount, status: card.status, expired, expiresAt: card.expiresAt?.toISOString() ?? null, recipientName: card.recipientName };
  }

  /** Notificación de la pasarela o consulta al volver del pago. */
  async applyPaymentUpdate(method: PaymentMethod, u: PaymentUpdate, source: "webhook" | "return") {
    const card = await this.prisma.giftCard.findUnique({ where: { paymentReference: u.reference } });
    if (!card || card.paymentMethod !== method) {
      this.logger.warn(`Notificación de ${method} para una tarjeta desconocida: ${u.reference}`);
      return { ok: false };
    }
    if (u.amount !== undefined && u.amount !== card.initialAmount) {
      this.logger.error(`Monto distinto en la tarjeta ${card.id} (${source}): ${u.amount} vs ${card.initialAmount}`);
      return { ok: false };
    }
    if (u.status === "APPROVED") {
      if (card.paidAt) return { ok: true };
      const activated = await this.activate(card.id, { transactionId: u.transactionId, note: `Pago aprobado (${method})` });
      if (activated) await this.deliver(activated, true);
    } else if (u.status === "REFUNDED" && card.status !== "CANCELLED") {
      await this.prisma.giftCard.update({ where: { id: card.id }, data: { status: "CANCELLED" } });
    } else if (u.transactionId && u.transactionId !== card.providerTransactionId) {
      await this.prisma.giftCard.update({ where: { id: card.id }, data: { providerTransactionId: u.transactionId } });
    }
    return { ok: true };
  }

  /** Activa la tarjeta: carga el saldo y fija el vencimiento. Devuelve null si ya estaba activa. */
  private async activate(id: string, opts: { transactionId?: string; note: string; actorId?: string }) {
    const now = new Date();
    const expiresAt = bogotaDayRange(bogotaDate(now, VALID_DAYS)).end;
    return this.prisma.$transaction(async (tx) => {
      const card = await tx.giftCard.findUnique({ where: { id } });
      if (!card || card.paidAt) return null;
      const { count } = await tx.giftCard.updateMany({
        where: { id, paidAt: null },
        data: { status: "ACTIVE", balance: card.initialAmount, paidAt: now, expiresAt, providerTransactionId: opts.transactionId ?? card.providerTransactionId },
      });
      if (count !== 1) return null;
      await tx.giftCardTransaction.create({ data: { giftCardId: id, amount: card.initialAmount, balance: card.initialAmount, note: opts.note, actorId: opts.actorId } });
      return tx.giftCard.findUniqueOrThrow({ where: { id } });
    });
  }

  /** Envía la tarjeta al destinatario (si toca ya) y el comprobante a quien compró. */
  private async deliver(card: GiftCard, receipt: boolean) {
    const locale = card.locale === "en" ? "en" : "es";
    const expires = card.expiresAt ? formatDate(card.expiresAt, locale) : "";
    const due = card.recipientEmail && (!card.sendAt || card.sendAt <= new Date());
    if (due) await this.sendToRecipient(card, card.recipientEmail!);
    if (receipt) {
      void this.mail.send(card.purchaserEmail, "giftCardReceipt", {
        locale,
        name: card.purchaserName.split(" ")[0],
        recipient: card.recipientName,
        amount: formatCop(card.initialAmount),
        code: card.code,
        expires,
        sentToRecipient: Boolean(card.recipientEmail),
        sendDate: card.sendAt && !due ? formatDate(card.sendAt, locale) : "",
      });
    }
  }

  private async sendToRecipient(card: GiftCard, to: string) {
    const locale = card.locale === "en" ? "en" : "es";
    const ok = await this.mail.send(to, "giftCard", {
      locale,
      recipient: card.recipientName.split(" ")[0],
      from: card.purchaserName,
      amount: formatCop(card.initialAmount),
      message: card.message ?? "",
      code: card.code,
      expires: card.expiresAt ? formatDate(card.expiresAt, locale) : "",
      balanceUrl: `${this.cfg.webUrl}${locale === "en" ? "/en/gift-cards" : "/tarjetas-regalo"}#saldo`,
    });
    if (ok) await this.prisma.giftCard.update({ where: { id: card.id }, data: { deliveredAt: new Date() } });
    return ok;
  }

  /** Envía las tarjetas programadas cuya fecha ya llegó. */
  async deliverScheduled() {
    const due = await this.prisma.giftCard.findMany({ where: { status: "ACTIVE", deliveredAt: null, recipientEmail: { not: null }, sendAt: { lte: new Date() } }, take: 50 });
    for (const card of due) await this.sendToRecipient(card, card.recipientEmail!);
    return due.length;
  }

  // ------------------------------------------------------------ panel

  async list(q: GiftCardListDto) {
    const where: Prisma.GiftCardWhereInput = {};
    if (q.status) where.status = q.status;
    if (q.q) {
      const code = normalizeCode(q.q);
      where.OR = [
        ...(code ? [{ code }] : []),
        { code: { contains: q.q.toUpperCase() } },
        { purchaserName: { contains: q.q, mode: "insensitive" } },
        { purchaserEmail: { contains: q.q.toLowerCase() } },
        { recipientName: { contains: q.q, mode: "insensitive" } },
        { recipientEmail: { contains: q.q.toLowerCase() } },
      ];
    }
    const [items, active, sold] = await Promise.all([
      this.prisma.giftCard.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
      this.prisma.giftCard.aggregate({ where: { status: "ACTIVE", expiresAt: { gt: new Date() } }, _sum: { balance: true }, _count: { _all: true } }),
      this.prisma.giftCard.aggregate({ where: { paidAt: { not: null } }, _sum: { initialAmount: true }, _count: { _all: true } }),
    ]);
    return {
      items,
      stats: { activeCount: active._count._all, outstanding: active._sum.balance ?? 0, soldCount: sold._count._all, soldAmount: sold._sum.initialAmount ?? 0 },
      paymentMethods: this.payments.status(),
    };
  }

  async get(id: string) {
    const card = await this.prisma.giftCard.findUnique({ where: { id }, include: { transactions: { orderBy: { createdAt: "desc" } } } });
    if (!card) throw new NotFoundException("Tarjeta no encontrada");
    return card;
  }

  /** Tarjeta vendida en el restaurante: se crea ya activa. */
  async issue(dto: GiftCardIssueDto, actorId: string) {
    const { sendEmail, amount, ...data } = dto;
    let card: GiftCard | undefined;
    for (let attempt = 0; !card; attempt++) {
      try {
        card = await this.prisma.giftCard.create({
          data: { ...data, code: newCode(), initialAmount: amount, balance: 0, status: "PENDING_PAYMENT", issuedByAdmin: true, recipientEmail: dto.recipientEmail ?? null, message: dto.message ?? null },
        });
      } catch (e) {
        if (attempt < 3 && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
        throw e;
      }
    }
    const active = (await this.activate(card.id, { note: "Vendida en el restaurante", actorId }))!;
    if (sendEmail) await this.deliver(active, true);
    return this.get(active.id);
  }

  /** Consumo en el restaurante: descuenta del saldo. */
  async redeem(id: string, dto: GiftCardRedeemDto, actorId?: string) {
    await this.prisma.$transaction((tx) => this.redeemIn(tx, { id }, dto.amount, dto.note ?? "Consumo en el restaurante", actorId));
    return this.get(id);
  }

  /** Descuenta del saldo dentro de una transacción ya abierta (lo usa el checkout de pedidos). */
  async redeemIn(tx: Prisma.TransactionClient, where: { id: string } | { code: string }, amount: number, note: string, actorId?: string) {
    const card = await tx.giftCard.findUnique({ where });
    if (!card) throw new NotFoundException("Tarjeta no encontrada");
    if (card.status !== "ACTIVE") throw new BadRequestException(card.status === "REDEEMED" ? "La tarjeta ya no tiene saldo" : "La tarjeta no está activa");
    if (card.expiresAt && card.expiresAt <= new Date()) throw new BadRequestException("La tarjeta está vencida");
    if (amount > card.balance) throw new BadRequestException(`El saldo disponible es ${formatCop(card.balance)}`);
    const balance = card.balance - amount;
    // updateMany con el saldo leído: si dos cajas cobran a la vez, solo una pasa.
    const { count } = await tx.giftCard.updateMany({ where: { id: card.id, balance: card.balance }, data: { balance, status: balance === 0 ? "REDEEMED" : "ACTIVE" } });
    if (count !== 1) throw new BadRequestException("El saldo cambió mientras tanto. Vuelve a intentarlo.");
    await tx.giftCardTransaction.create({ data: { giftCardId: card.id, amount: -amount, balance, note, actorId } });
    return { balance };
  }

  /** Devuelve al saldo lo que se usó en un pedido cancelado. Una tarjeta anulada no se recarga. */
  async restoreIn(tx: Prisma.TransactionClient, code: string, amount: number, note: string, actorId?: string) {
    const { count } = await tx.giftCard.updateMany({ where: { code, status: { in: ["ACTIVE", "REDEEMED"] } }, data: { balance: { increment: amount }, status: "ACTIVE" } });
    if (count !== 1) {
      this.logger.warn(`No se pudo devolver ${formatCop(amount)} a la tarjeta ${mask(code)}: está anulada o ya no existe`);
      return false;
    }
    const card = await tx.giftCard.findUniqueOrThrow({ where: { code } });
    await tx.giftCardTransaction.create({ data: { giftCardId: card.id, amount, balance: card.balance, note, actorId } });
    return true;
  }

  /** Tarjeta utilizable para pagar un pedido, o null si no existe, no está activa o venció. */
  async usable(rawCode: string) {
    const code = normalizeCode(rawCode);
    const card = code ? await this.prisma.giftCard.findUnique({ where: { code } }) : null;
    if (!card || card.status !== "ACTIVE" || card.balance <= 0 || (card.expiresAt && card.expiresAt <= new Date())) return null;
    return { code: card.code, masked: mask(card.code), balance: card.balance };
  }

  async cancel(id: string, actorId: string) {
    const card = await this.prisma.giftCard.findUnique({ where: { id } });
    if (!card) throw new NotFoundException("Tarjeta no encontrada");
    if (card.status === "CANCELLED") return this.get(id);
    await this.prisma.$transaction([
      this.prisma.giftCard.update({ where: { id }, data: { status: "CANCELLED", balance: 0 } }),
      ...(card.balance > 0 ? [this.prisma.giftCardTransaction.create({ data: { giftCardId: id, amount: -card.balance, balance: 0, note: "Tarjeta anulada", actorId } })] : []),
    ]);
    return this.get(id);
  }

  async resend(id: string) {
    const card = await this.prisma.giftCard.findUnique({ where: { id } });
    if (!card) throw new NotFoundException("Tarjeta no encontrada");
    if (card.status !== "ACTIVE") throw new BadRequestException("Solo se reenvían tarjetas activas");
    const ok = await this.sendToRecipient(card, card.recipientEmail ?? card.purchaserEmail);
    if (!ok) throw new BadGatewayException("No se pudo enviar el correo. Revisa la configuración de correo.");
    return this.get(id);
  }
}
