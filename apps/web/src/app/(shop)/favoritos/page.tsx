"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product/ProductCard";
import { useAuth } from "@/components/store/auth";
import { useFavorites } from "@/components/store/favorites";
import { HeartIcon } from "@/components/icons";
import { api } from "@/lib/api";
import type { Paged, ProductCard as P } from "@/lib/types";

export default function FavoritesPage() {
  const { user } = useAuth();
  const { ids } = useFavorites();
  const [items, setItems] = useState<P[] | null>(null);
  const key = [...ids].sort().join(",");

  useEffect(() => {
    if (!key) {
      setItems([]);
      return;
    }
    api<Paged<P>>(`/catalog/products?ids=${key}&porPagina=60`).then((r) => setItems(r.items)).catch(() => setItems([]));
  }, [key]);

  return (
    <div className="container-x pt-10">
      <p className="eyebrow">Tu selección</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Favoritos</h1>
      {!user && ids.size > 0 && (
        <p className="mt-4 text-sm text-mute">
          Tus favoritos se guardan en este navegador. <Link href="/ingresar?next=/favoritos" className="underline">Inicia sesión</Link> para tenerlos en todos tus dispositivos.
        </p>
      )}
      {items === null ? (
        <div className="mt-10 grid grid-cols-2 gap-5 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-[4/5]" />)}</div>
      ) : items.length === 0 ? (
        <div className="mt-10 flex flex-col items-center border border-dashed border-line py-24 text-center">
          <HeartIcon className="h-10 w-10 text-steel-400" />
          <p className="mt-4 font-medium">Aún no tienes favoritos</p>
          <p className="mt-1 text-sm text-mute">Toca el corazón en cualquier producto para guardarlo aquí.</p>
          <Link href="/tienda" className="btn-primary mt-6">Explorar la tienda</Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
