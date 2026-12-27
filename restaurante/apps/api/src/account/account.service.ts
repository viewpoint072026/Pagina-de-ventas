import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Address, Prisma } from "@prisma/client";
import { toPublicUser } from "../auth/auth.service";
import { PrismaService } from "../prisma/prisma.service";
import type { AddressDto, ProfileDto } from "./dto";

type Tx = Prisma.TransactionClient;

export const MAX_ADDRESSES = 10;

const present = ({ userId: _u, createdAt: _c, ...a }: Address) => a;

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async updateProfile(userId: string, dto: ProfileDto) {
    const user = await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const after = await tx.user.update({
        where: { id: userId },
        data: { firstName: dto.firstName, lastName: dto.lastName, phone: dto.phone ?? null, locale: dto.locale, marketingOptIn: dto.marketingOptIn },
      });
      // El boletín sigue la casilla de la cuenta, pero solo cuando cambia: quien se suscribió por el sitio no se da de baja al editar su nombre.
      if (before.marketingOptIn !== after.marketingOptIn) {
        if (after.marketingOptIn) await tx.newsletterSubscriber.upsert({ where: { email: after.email }, create: { email: after.email, locale: after.locale }, update: { locale: after.locale } });
        else await tx.newsletterSubscriber.deleteMany({ where: { email: after.email } });
      }
      return after;
    });
    return toPublicUser(user);
  }

  // ------------------------------------------------------------ direcciones

  /** La predeterminada primero y luego las más recientes. */
  async addresses(userId: string) {
    const rows = await this.prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
    return rows.map(present);
  }

  createAddress(userId: string, dto: AddressDto) {
    return this.locked(userId, async (tx) => {
      const count = await tx.address.count({ where: { userId } });
      if (count >= MAX_ADDRESSES) throw new ConflictException(`Puedes guardar hasta ${MAX_ADDRESSES} direcciones: borra una para agregar otra`);
      const isDefault = dto.isDefault || count === 0;
      if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return present(await tx.address.create({ data: { ...this.data(dto), userId, isDefault } }));
    });
  }

  updateAddress(userId: string, id: string, dto: AddressDto) {
    return this.locked(userId, async (tx) => {
      const current = await this.own(tx, userId, id);
      // Siempre hay una predeterminada: se cambia eligiendo otra, no desmarcándola.
      const isDefault = current.isDefault || Boolean(dto.isDefault);
      if (isDefault && !current.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return present(await tx.address.update({ where: { id }, data: { ...this.data(dto), isDefault } }));
    });
  }

  deleteAddress(userId: string, id: string) {
    return this.locked(userId, async (tx) => {
      const current = await this.own(tx, userId, id);
      await tx.address.delete({ where: { id } });
      if (!current.isDefault) return;
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    });
  }

  private data(dto: AddressDto) {
    return {
      label: dto.label, fullName: dto.fullName, phone: dto.phone, line1: dto.line1, line2: dto.line2 ?? null,
      neighborhood: dto.neighborhood, city: dto.city, department: dto.department, notes: dto.notes ?? null,
    };
  }

  private async own(tx: Tx, userId: string, id: string) {
    const a = await tx.address.findFirst({ where: { id, userId } });
    if (!a) throw new NotFoundException("Dirección no encontrada");
    return a;
  }

  /** Un cambio de direcciones a la vez por cliente: así el tope y «una sola predeterminada» se cumplen siempre. */
  private locked<T>(userId: string, fn: (tx: Tx) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      return fn(tx);
    });
  }

  // ------------------------------------------------------------ favoritos

  async favoriteSlugs(userId: string) {
    const rows = await this.prisma.favoriteDish.findMany({ where: { userId }, select: { dish: { select: { slug: true } } } });
    return rows.map((r) => r.dish.slug);
  }

  async addFavorite(userId: string, slug: string) {
    const dish = await this.prisma.dish.findFirst({ where: { slug, active: true, category: { active: true } }, select: { id: true } });
    if (!dish) throw new NotFoundException("Plato no encontrado");
    await this.prisma.favoriteDish.upsert({ where: { userId_dishId: { userId, dishId: dish.id } }, create: { userId, dishId: dish.id }, update: {} });
  }

  /** Quitar uno que no estaba (o que ya no está en la carta) no es un error. */
  async removeFavorite(userId: string, slug: string) {
    await this.prisma.favoriteDish.deleteMany({ where: { userId, dish: { slug } } });
  }
}
