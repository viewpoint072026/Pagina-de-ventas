"use client";

import { load, save } from "@/lib/storage";

const KEY = "tienda.recent.v1";

/** Productos vistos recientemente (solo en este navegador). */
export function rememberProduct(id: string) {
  const list = load<string[]>(KEY, []).filter((x) => x !== id);
  save(KEY, [id, ...list].slice(0, 12));
}

export const recentIds = () => load<string[]>(KEY, []);
