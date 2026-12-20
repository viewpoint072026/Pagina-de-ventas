import "server-only";
import { notFound } from "next/navigation";

const BASE = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/**
 * Lecturas del catálogo desde Server Components. Se cachean unos segundos
 * (ISR) para que la tienda responda rápido y siga actualizada.
 */
export async function serverGet<T>(path: string, opts: { revalidate?: number; allow404?: boolean } = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { next: { revalidate: opts.revalidate ?? 60 } });
  if (res.status === 404 && !opts.allow404) notFound();
  if (!res.ok) throw new Error(`API ${res.status} en ${path}`);
  return (await res.json()) as T;
}

/** Igual que serverGet pero sin romper la página si la API no responde (secciones opcionales). */
export async function serverTry<T>(path: string, fallback: T, revalidate = 60): Promise<T> {
  try {
    return await serverGet<T>(path, { revalidate, allow404: true });
  } catch {
    return fallback;
  }
}
