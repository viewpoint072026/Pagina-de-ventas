"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { load, save } from "@/lib/storage";
import { useAuth } from "./auth";
import { useToast } from "./toast";

type Ctx = { ids: Set<string>; toggle: (productId: string, name?: string) => void; has: (id: string) => boolean };
const KEY = "tienda.favorites.v1";
const FavCtx = createContext<Ctx | null>(null);

export function useFavorites() {
  const c = useContext(FavCtx);
  if (!c) throw new Error("useFavorites fuera de FavoritesProvider");
  return c;
}

/** Favoritos: en el navegador como invitado y en la cuenta con sesión (se unen al iniciar sesión). */
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const local = load<string[]>(KEY, []);
    if (!user) {
      setIds(new Set(local));
      return;
    }
    const sync = local.length
      ? api<string[]>("/me/favorites/merge", { method: "POST", json: { productIds: local } }).then((r) => {
          save(KEY, []);
          return r;
        })
      : api<string[]>("/me/favorites/ids");
    sync.then((r) => setIds(new Set(r))).catch(() => setIds(new Set(local)));
  }, [user]);

  const toggle = useCallback(
    (productId: string, name?: string) => {
      const on = !ids.has(productId);
      const next = new Set(ids);
      if (on) next.add(productId);
      else next.delete(productId);
      setIds(next);
      if (user) {
        const req = on ? api<string[]>("/me/favorites", { method: "POST", json: { productId } }) : api<string[]>(`/me/favorites/${productId}`, { method: "DELETE" });
        req.then((r) => setIds(new Set(r))).catch(() => notify("No pudimos actualizar tus favoritos", { tone: "error" }));
      } else {
        save(KEY, [...next]);
      }
      notify(on ? `${name ?? "Producto"} guardado en favoritos` : "Eliminado de favoritos", on ? { tone: "success", action: { label: "Ver", href: "/favoritos" } } : undefined);
    },
    [ids, user, notify],
  );

  const value = useMemo(() => ({ ids, toggle, has: (id: string) => ids.has(id) }), [ids, toggle]);
  return <FavCtx.Provider value={value}>{children}</FavCtx.Provider>;
}
