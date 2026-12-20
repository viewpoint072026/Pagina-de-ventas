import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { toPublicUser } from "../auth/auth.service";
import { cardInclude, toCard } from "../catalog/presenter";
import type { AddressDto, UpdateProfileDto } from "./dto";

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const u = await this.prisma.user.update({ where: { id: userId }, data: dto });
    if (dto.marketingOptIn) await this.prisma.newsletterSubscriber.upsert({ where: { email: u.email }, create: { email: u.email }, update: {} });
    return toPublicUser(u);
  }

  addresses(userId: string) {
    return this.prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
  }

  async createAddress(userId: string, dto: AddressDto) {
    const count = await this.prisma.address.count({ where: { userId } });
    if (count >= 10) throw new NotFoundException("Puedes guardar hasta 10 direcciones");
    const isDefault = dto.isDefault || count === 0;
    return this.prisma.$transaction(async (tx) => {
      if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.create({ data: { ...dto, userId, isDefault } });
    });
  }

  async updateAddress(userId: string, id: string, dto: AddressDto) {
    await this.ownAddress(userId, id);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.update({ where: { id }, data: { ...dto, isDefault: dto.isDefault ?? undefined } });
    });
  }

  async deleteAddress(userId: string, id: string) {
    const a = await this.ownAddress(userId, id);
    await this.prisma.address.delete({ where: { id } });
    if (a.isDefault) {
      const next = await this.prisma.address.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
      if (next) await this.prisma.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  }

  private async ownAddress(userId: string, id: string) {
    const a = await this.prisma.address.findFirst({ where: { id, userId } });
    if (!a) throw new NotFoundException("Dirección no encontrada");
    return a;
  }

  async favorites(userId: string) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId, product: { status: "ACTIVE" } },
      orderBy: { createdAt: "desc" },
      include: { product: { include: cardInclude } },
    });
    return rows.map((r) => toCard(r.product));
  }

  async favoriteIds(userId: string) {
    const rows = await this.prisma.favorite.findMany({ where: { userId }, select: { productId: true } });
    return rows.map((r) => r.productId);
  }

  async addFavorites(userId: string, productIds: string[]) {
    const existing = await this.prisma.product.findMany({ where: { id: { in: productIds.slice(0, 100) } }, select: { id: true } });
    await this.prisma.favorite.createMany({ data: existing.map((p) => ({ userId, productId: p.id })), skipDuplicates: true });
    return this.favoriteIds(userId);
  }

  async removeFavorite(userId: string, productId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId, productId } });
    return this.favoriteIds(userId);
  }
}
