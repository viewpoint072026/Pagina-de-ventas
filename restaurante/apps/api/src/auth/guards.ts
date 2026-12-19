import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Role } from "@prisma/client";
import type { Request } from "express";
import { PrismaService } from "../prisma/prisma.service";
import { IS_PUBLIC, OPTIONAL_AUTH, ROLES, type AuthUser } from "./decorators";

type AccessPayload = { sub: string; sid: string; iat: number };

/**
 * Guard global: valida el access token (JWT corto) y comprueba en base de datos
 * que la sesión siga activa y la cuenta no esté suspendida, para que un logout,
 * un cambio de contraseña o una suspensión surtan efecto de inmediato.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      const optional = this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH, targets);
      // Sesión opcional: sin cabecera es anónima; con un token caducado responde 401
      // para que la web lo renueve y repita la petición.
      if (optional && ctx.switchToHttp().getRequest<Request>().headers.authorization) return this.authenticate(ctx);
      return true;
    }
    return this.authenticate(ctx);
  }

  private async authenticate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const [type, token] = (req.headers.authorization ?? "").split(" ");
    if (type !== "Bearer" || !token) throw new UnauthorizedException();
    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token);
    } catch {
      throw new UnauthorizedException();
    }
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      select: { revokedAt: true, expiresAt: true, user: { select: { id: true, role: true, status: true } } },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.id !== payload.sub) {
      throw new UnauthorizedException();
    }
    if (session.user.status !== "ACTIVE") throw new ForbiddenException("Cuenta suspendida");
    req.user = { id: session.user.id, role: session.user.role };
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user) throw new UnauthorizedException();
    if (!roles.includes(user.role)) throw new ForbiddenException();
    return true;
  }
}

/**
 * Las rutas que usan la cookie de sesión exigen que el Origin (si viene)
 * sea uno de los permitidos. Complementa SameSite=Lax contra CSRF.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject("WEB_ORIGINS") private readonly origins: string[]) {}
  canActivate(ctx: ExecutionContext) {
    const origin = ctx.switchToHttp().getRequest<Request>().get("origin");
    if (origin && !this.origins.includes(origin)) throw new ForbiddenException("Origen no permitido");
    return true;
  }
}
