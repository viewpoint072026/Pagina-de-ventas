import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Prisma, type User } from "@prisma/client";
import * as argon2 from "argon2";
import { CONFIG, type AppConfig } from "../config";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import { randomToken, safeEqualHex, sha256 } from "../common/crypto";
import type { ClientInfo } from "../common/request-context";
import type { MailLocale } from "../mail/templates";
import type { ChangePasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from "./dto";

export const ARGON_OPTS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
const INVALID = "Correo o contraseña incorrectos";

export type PublicUser = Pick<User, "id" | "email" | "firstName" | "lastName" | "phone" | "role" | "locale" | "marketingOptIn" | "createdAt">;
export type AuthResult = { user: PublicUser; accessToken: string; refreshToken: string; refreshExpiresAt: Date };

export function toPublicUser(u: User): PublicUser {
  const { id, email, firstName, lastName, phone, role, locale, marketingOptIn, createdAt } = u;
  return { id, email, firstName, lastName, phone, role, locale, marketingOptIn, createdAt };
}

const mailLocale = (u: Pick<User, "locale">): MailLocale => (u.locale === "en" ? "en" : "es");

const REFRESH_GRACE_MS = 30_000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger("Auth");
  /** Hash ficticio para igualar tiempos cuando el usuario no existe. */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  async register(dto: RegisterDto, client: ClientInfo): Promise<AuthResult> {
    const passwordHash = await argon2.hash(dto.password, ARGON_OPTS);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          locale: dto.locale ?? "es",
          marketingOptIn: dto.marketingOptIn ?? false,
        },
      });
      if (user.marketingOptIn) {
        await this.prisma.newsletterSubscriber.upsert({ where: { email: user.email }, create: { email: user.email, locale: user.locale }, update: {} });
      }
      void this.mail.send(user.email, "welcome", { name: user.firstName, locale: mailLocale(user) });
      return this.issueSession(user, client);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ConflictException("Ya existe una cuenta con ese correo");
      }
      throw e;
    }
  }

  async login(dto: LoginDto, client: ClientInfo): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      await argon2.verify(await this.getDummyHash(), dto.password).catch(() => false);
      throw new UnauthorizedException(INVALID);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException("Cuenta bloqueada temporalmente por intentos fallidos. Inténtalo más tarde.");
    }
    if (!(await argon2.verify(user.passwordHash, dto.password))) {
      const failed = user.failedLoginCount + 1;
      const lock = failed >= this.cfg.maxFailedLogins;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + this.cfg.lockMinutes * 60_000) : undefined },
      });
      if (lock) this.logger.warn(`Cuenta ${user.id} bloqueada ${this.cfg.lockMinutes} min por intentos fallidos (${client.ip})`);
      throw new UnauthorizedException(INVALID);
    }
    if (user.status !== "ACTIVE") throw new ForbiddenException("Cuenta suspendida. Escríbenos desde la página de contacto.");
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    return this.issueSession(updated, client);
  }

  /** Rota el refresh token. Formato: `<sessionId>.<secreto>`. */
  async refresh(token: string | undefined, client: ClientInfo): Promise<AuthResult> {
    const parsed = this.parseRefresh(token);
    if (!parsed) throw new UnauthorizedException();
    const session = await this.prisma.session.findUnique({ where: { id: parsed.sessionId }, include: { user: true } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) throw new UnauthorizedException();
    const presented = sha256(parsed.secret);
    const current = safeEqualHex(session.refreshTokenHash, presented);
    // Gracia breve para el token recién rotado: dos pestañas o navegaciones rápidas
    // pueden renovar a la vez sin que eso cierre la sesión.
    const justRotated =
      !current &&
      session.previousTokenHash !== null &&
      session.rotatedAt !== null &&
      Date.now() - session.rotatedAt.getTime() < REFRESH_GRACE_MS &&
      safeEqualHex(session.previousTokenHash, presented);
    if (!current && !justRotated) {
      // Token viejo reutilizado: posible robo. Se revoca la sesión entera.
      await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date(), revokedReason: "refresh_reuse" } });
      this.logger.warn(`Reutilización de refresh token en la sesión ${session.id}`);
      throw new UnauthorizedException();
    }
    if (session.user.status !== "ACTIVE") throw new ForbiddenException("Cuenta suspendida");
    const secret = randomToken();
    // Actualización condicional: si dos peticiones rotan a la vez, solo una gana.
    const { count } = await this.prisma.session.updateMany({
      where: { id: session.id, refreshTokenHash: session.refreshTokenHash, revokedAt: null },
      data: {
        refreshTokenHash: sha256(secret),
        // En la gracia se conserva el anterior original para no extender la ventana en cadena.
        previousTokenHash: current ? session.refreshTokenHash : session.previousTokenHash,
        rotatedAt: current ? new Date() : session.rotatedAt,
        lastUsedAt: new Date(),
        ip: client.ip,
        userAgent: client.userAgent,
      },
    });
    if (count !== 1) throw new UnauthorizedException();
    return {
      user: toPublicUser(session.user),
      accessToken: await this.signAccess(session.user.id, session.id),
      refreshToken: `${session.id}.${secret}`,
      refreshExpiresAt: session.expiresAt,
    };
  }

  async logout(token: string | undefined) {
    const parsed = this.parseRefresh(token);
    if (!parsed) return;
    const s = await this.prisma.session.findUnique({ where: { id: parsed.sessionId } });
    if (!s || s.revokedAt || !safeEqualHex(s.refreshTokenHash, sha256(parsed.secret))) return;
    await this.prisma.session.update({ where: { id: s.id }, data: { revokedAt: new Date(), revokedReason: "logout" } });
  }

  /** Siempre responde igual exista o no el correo, para no revelar cuentas. */
  async forgotPassword(email: string, client: ClientInfo) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== "ACTIVE") return;
    const recent = await this.prisma.passwordResetToken.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
    if (recent >= 5) return;
    const token = randomToken();
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + this.cfg.resetTtlMinutes * 60_000) },
      }),
    ]);
    // Sin await: el tiempo de respuesta no debe delatar si la cuenta existe.
    void this.mail.send(user.email, "passwordReset", {
      name: user.firstName,
      url: `${this.cfg.webUrl}${this.accountPath(user, "reset")}?token=${encodeURIComponent(token)}`,
      minutes: this.cfg.resetTtlMinutes,
      locale: mailLocale(user),
    });
    this.logger.log(`Recuperación de contraseña solicitada para ${user.id} (${client.ip})`);
  }

  async resetPassword(dto: ResetPasswordDto) {
    const rec = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(dto.token) } });
    if (!rec || rec.usedAt || rec.expiresAt < new Date()) throw new BadRequestException("El enlace no es válido o ya venció");
    const passwordHash = await argon2.hash(dto.password, ARGON_OPTS);
    const user = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.passwordResetToken.updateMany({ where: { id: rec.id, usedAt: null }, data: { usedAt: new Date() } });
      if (count !== 1) throw new BadRequestException("El enlace no es válido o ya venció");
      const u = await tx.user.update({ where: { id: rec.userId }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
      await tx.session.updateMany({ where: { userId: rec.userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "password_reset" } });
      return u;
    });
    void this.mail.send(user.email, "passwordChanged", { name: user.firstName, recoverUrl: `${this.cfg.webUrl}${this.accountPath(user, "forgot")}`, locale: mailLocale(user) });
  }

  async changePassword(userId: string, dto: ChangePasswordDto, keepSessionId?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await argon2.verify(user.passwordHash, dto.currentPassword))) throw new UnauthorizedException("La contraseña actual no es correcta");
    const passwordHash = await argon2.hash(dto.newPassword, ARGON_OPTS);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null, ...(keepSessionId ? { id: { not: keepSessionId } } : {}) },
        data: { revokedAt: new Date(), revokedReason: "password_change" },
      }),
    ]);
    void this.mail.send(user.email, "passwordChanged", { name: user.firstName, recoverUrl: `${this.cfg.webUrl}${this.accountPath(user, "forgot")}`, locale: mailLocale(user) });
  }

  async me(userId: string) {
    return toPublicUser(await this.prisma.user.findUniqueOrThrow({ where: { id: userId } }));
  }

  sessionIdFromRefresh(token?: string) {
    return this.parseRefresh(token)?.sessionId;
  }

  /**
   * Páginas de recuperación: los administradores usan las del panel (/admin/…); los clientes,
   * las del sitio en su idioma (llegan con la cuenta del cliente, tarea 8).
   */
  private accountPath(user: Pick<User, "role" | "locale">, page: "reset" | "forgot") {
    if (user.role === "ADMIN") return page === "reset" ? "/admin/restablecer" : "/admin/recuperar";
    if (user.locale === "en") return page === "reset" ? "/en/reset-password" : "/en/forgot-password";
    return page === "reset" ? "/restablecer" : "/recuperar";
  }

  private async issueSession(user: User, client: ClientInfo): Promise<AuthResult> {
    const secret = randomToken();
    const expiresAt = new Date(Date.now() + this.cfg.refreshTtlDays * 86_400_000);
    const session = await this.prisma.session.create({
      data: { userId: user.id, refreshTokenHash: sha256(secret), expiresAt, ip: client.ip, userAgent: client.userAgent },
    });
    return {
      user: toPublicUser(user),
      accessToken: await this.signAccess(user.id, session.id),
      refreshToken: `${session.id}.${secret}`,
      refreshExpiresAt: expiresAt,
    };
  }

  private signAccess(userId: string, sessionId: string) {
    return this.jwt.signAsync({ sub: userId, sid: sessionId });
  }

  private parseRefresh(token?: string) {
    if (!token) return null;
    const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,})$/.exec(token);
    return m ? { sessionId: m[1], secret: m[2] } : null;
  }

  private getDummyHash() {
    this.dummyHash ??= argon2.hash(randomToken(), ARGON_OPTS);
    return this.dummyHash;
  }
}
