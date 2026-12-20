"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Paged, ProductCard as P } from "@/lib/types";
import { ProductCard } from "../product/ProductCard";

/**
 * Cuadrícula con carga progresiva: "Cargar más" agrega la siguiente página
 * sin recargar. Los enlaces de página quedan para buscadores y sin JavaScript.
 */
export function ProductGrid({ initial, query }: { initial: Paged<P>; query: string }) {
  const [items, setItems] = useState(initial.items);
  const [page, setPage] = useState(initial.page);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems(initial.items);
    setPage(initial.page);
  }, [initial]);

  const more = async () => {
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams(query);
      q.set("pagina", String(page + 1));
      const r = await api<Paged<P>>(`/catalog/products?${q.toString()}`);
      setItems((x) => [...x, ...r.items.filter((p) => !x.some((y) => y.id === p.id))]);
      setPage(r.page);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const shown = items.length;
  const hasMore = page < initial.pages;
  const pageHref = (n: number) => {
    const q = new URLSearchParams(query);
    q.set("pagina", String(n));
    return `?${q.toString()}`;
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3">
        {items.map((p, i) => (
          <ProductCard key={p.id} product={p} priority={i < 3} className="animate-fade-up" />
        ))}
      </div>
      <div className="mt-14 flex flex-col items-center gap-4">
        <p className="text-xs text-mute">
          Mostrando {shown} de {initial.total}
        </p>
        <div className="h-[2px] w-48 bg-line">
          <div className="h-full bg-ink transition-all" style={{ width: `${Math.min(100, (shown / Math.max(1, initial.total)) * 100)}%` }} />
        </div>
        {hasMore && (
          <button onClick={more} disabled={loading} className="btn-outline mt-2 min-w-56">
            {loading ? "Cargando…" : "Cargar más"}
          </button>
        )}
        {error && <p className="error-text">{error}</p>}
        {initial.pages > 1 && (
          <nav aria-label="Páginas" className="mt-2 flex gap-1 text-xs">
            {Array.from({ length: initial.pages }, (_, i) => i + 1).map((n) => (
              <Link key={n} href={pageHref(n)} scroll className={`flex h-8 w-8 items-center justify-center border ${n === initial.page ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`} aria-current={n === initial.page ? "page" : undefined}>
                {n}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
