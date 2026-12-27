import { fold } from "./menu.ts";
import type { CartLine, OrderLocation, OrderType } from "./orders.ts";

/** Tipos y utilidades de la cuenta del cliente. */

/** GET /me/addresses */
export type Address = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  neighborhood: string | null;
  city: string;
  department: string;
  notes: string | null;
  isDefault: boolean;
};
export const MAX_ADDRESSES = 10;

/** GET /me/orders/:number/reorder */
export type Reorder = { type: OrderType; location: string; zoneId: string | null; neighborhood: string | null; lines: Omit<CartLine, "key">[]; unavailable: string[]; changed: string[] };

/** La misma regla de la API: mínimo 8 caracteres, con letras y números. */
export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

/** A dónde volver después de ingresar: solo rutas de este sitio (nunca otro dominio). */
export function safeNext(next: string | null, fallback: string): string {
  if (!next) return fallback;
  try {
    const base = "https://sitio.invalid";
    const url = new URL(next, base);
    return next.startsWith("/") && url.origin === base ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}

const same = (a: string, b: string) => fold(a).trim() === fold(b).trim();

/** Sede y zona que llevan a esa dirección (primero la sede elegida), o null si todavía no llegamos. */
export function coverage(a: Pick<Address, "city" | "neighborhood">, locations: OrderLocation[], preferred?: string | null) {
  const near = locations.filter((l) => same(l.city, a.city)).sort((x, y) => Number(y.slug === preferred) - Number(x.slug === preferred));
  for (const l of near) {
    for (const z of l.zones) {
      const neighborhood = z.neighborhoods.find((n) => same(n, a.neighborhood ?? ""));
      if (neighborhood) return { location: l.slug, zoneId: z.id, neighborhood };
    }
  }
  return null;
}
