"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { formatCop } from "@/lib/format";
import { CloseIcon, SearchIcon } from "../icons";

type Suggest = {
  products: { id: string; slug: string; name: string; brand: string; price: number; compareAtPrice: number | null; image: { url: string; alt: string } | null }[];
  categories: { slug: string; name: string }[];
  total: number;
};

const POPULAR = ["Jeans", "Hoodie", "Chaqueta de cuero", "Tenis", "Blazer", "Camiseta oversize"];

/** Buscador con sugerencias en vivo (tolera tildes, plurales y sinónimos: "buzo" → sudaderas). */
export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [data, setData] = useState<Suggest | null>(null);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => input.current?.focus(), 50);
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
      window.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
      return () => {
        window.removeEventListener("keydown", onKey);
        document.body.style.overflow = "";
      };
    }
  }, [open, onClose]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setData(null);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      api<Suggest>(`/catalog/suggest?q=${encodeURIComponent(term)}`)
        .then(setData)
        .catch(() => setData(null))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  if (!open) return null;
  const go = (term: string) => {
    onClose();
    router.push(`/tienda?q=${encodeURIComponent(term)}`);
  };

  return (
    <div className="fixed inset-0 z-[70] animate-fade-in" role="dialog" aria-modal="true" aria-label="Buscar productos">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-paper shadow-2xl">
        <div className="container-x py-6 sm:py-10">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) go(q.trim());
            }}
            className="flex items-center gap-4 border-b border-ink pb-3"
          >
            <SearchIcon className="h-6 w-6 shrink-0" />
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Busca prendas, marcas o colores"
              className="w-full bg-transparent text-xl font-light outline-none placeholder:text-steel-500 sm:text-3xl"
              aria-label="Buscar"
              maxLength={80}
            />
            <button type="button" onClick={onClose} aria-label="Cerrar búsqueda" className="p-1">
              <CloseIcon className="h-6 w-6" />
            </button>
          </form>

          <div className="mt-6 max-h-[65vh] overflow-y-auto">
            {!data && (
              <div>
                <p className="eyebrow mb-3">Búsquedas populares</p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR.map((p) => (
                    <button key={p} onClick={() => go(p)} className="chip">
                      {p}
                    </button>
                  ))}
                </div>
                {loading && <p className="mt-6 text-sm text-mute">Buscando…</p>}
              </div>
            )}
            {data && (
              <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
                <div>
                  <p className="eyebrow mb-3">Categorías</p>
                  {data.categories.length ? (
                    <ul className="space-y-2">
                      {data.categories.map((c) => (
                        <li key={c.slug}>
                          <Link onClick={onClose} href={`/tienda?categoria=${c.slug}`} className="link-underline text-sm">
                            {c.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-mute">—</p>
                  )}
                </div>
                <div>
                  <p className="eyebrow mb-3">Productos {data.total > 0 && `· ${data.total}`}</p>
                  {data.products.length === 0 ? (
                    <p className="text-sm text-mute">No encontramos resultados para “{q}”. Prueba con otra palabra.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                      {data.products.map((p) => (
                        <Link key={p.id} href={`/producto/${p.slug}`} onClick={onClose} className="group">
                          <div className="relative aspect-[4/5] overflow-hidden bg-bone">
                            {p.image && <Image src={p.image.url} alt={p.image.alt} fill sizes="200px" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
                          </div>
                          <p className="mt-2 line-clamp-1 text-xs font-medium">{p.name}</p>
                          <p className="text-xs text-mute">{formatCop(p.price)}</p>
                        </Link>
                      ))}
                    </div>
                  )}
                  {data.total > 0 && (
                    <button onClick={() => go(q.trim())} className="btn-outline btn-sm mt-6">
                      Ver los {data.total} resultados
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
