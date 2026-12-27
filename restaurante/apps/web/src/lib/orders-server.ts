import type { OrderOptions } from "./orders";
import { API_INTERNAL_URL } from "./site-server";

/** Sedes, zonas de domicilio y medios de pago. null = la API no respondió. */
export async function getOrderOptions(): Promise<OrderOptions | null> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}/orders/options`, { next: { revalidate: 60, tags: ["orders"] }, signal: AbortSignal.timeout(4000) });
    return res.ok ? ((await res.json()) as OrderOptions) : null;
  } catch {
    return null;
  }
}
