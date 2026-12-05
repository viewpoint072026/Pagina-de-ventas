import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import type { Role } from "@prisma/client";

export type AuthUser = { id: string; role: Role };

export const IS_PUBLIC = "isPublic";
/** Ruta accesible sin sesión. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const OPTIONAL_AUTH = "optionalAuth";
/** Ruta pública que, si llega un access token válido, rellena el usuario (p. ej. checkout como invitado o con cuenta). */
export const OptionalAuth = () => SetMetadata(OPTIONAL_AUTH, true);

export const ROLES = "roles";
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
/** Panel de administración. */
export const AdminOnly = () => Roles("ADMIN");

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  return ctx.switchToHttp().getRequest().user;
});
