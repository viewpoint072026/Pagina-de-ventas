"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api";

/** Plato que alguien quiso guardar sin haber ingresado: se guarda apenas entra. */
const PENDING = "restaurante_favorito";

type Ctx = { has: (slug: string) => boolean; toggle: (slug: string) => Promise<void> };
const FavoritesContext = createContext<Ctx | null>(null);

export function useFavorites() {
  const c = useContext(FavoritesContext);
  if (!c) throw new Error("useFavorites fuera de FavoritesProvider");
  return c;
}

const NONE: ReadonlySet<string> = new Set();
const save = (slug: string, on: boolean) => api<void>(`/me/favorites/${encodeURIComponent(slug)}`, { method: on ? "PUT" : "DELETE" });

function takePending() {
  try {
    const slug = window.sessionStorage.getItem(PENDING);
    window.sessionStorage.removeItem(PENDING);
    return slug;
  } catch {
    return null;
  }
}

/** Platos favoritos de la cuenta, compartidos por la carta, las fichas y la página de favoritos. */
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { href } = useI18n();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [slugs, setSlugs] = useState<ReadonlySet<string>>(NONE);
  const userId = user?.id;

  const mark = useCallback((slug: string, on: boolean) => {
    setSlugs((s) => {
      const next = new Set(s);
      if (on) next.add(slug);
      else next.delete(slug);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!userId) return setSlugs(NONE);
    let alive = true;
    void (async () => {
      const pending = takePending();
      if (pending) await save(pending, true).catch(() => {});
      const list = await api<string[]>("/me/favorites/slugs").catch(() => null);
      if (alive && list) setSlugs(new Set(list));
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  const toggle = useCallback(
    async (slug: string) => {
      if (loading) return;
      if (!userId) {
        try {
          window.sessionStorage.setItem(PENDING, slug);
        } catch {
          // Sin almacenamiento, la persona lo marca de nuevo después de ingresar.
        }
        return router.push(`${href("/ingresar")}?next=${encodeURIComponent(pathname + window.location.search)}`);
      }
      const on = !slugs.has(slug);
      mark(slug, on);
      // Si la API falla, el marcador vuelve a como estaba.
      await save(slug, on).catch(() => mark(slug, !on));
    },
    [loading, userId, slugs, mark, router, href, pathname],
  );

  const value = useMemo(() => ({ has: (slug: string) => slugs.has(slug), toggle }), [slugs, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}
