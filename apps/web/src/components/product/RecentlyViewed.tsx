"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Paged, ProductCard } from "@/lib/types";
import { SectionHeader } from "../layout/Section";
import { recentIds } from "../store/recent";
import { ProductRail } from "./ProductRail";

export function RecentlyViewed({ exclude }: { exclude?: string }) {
  const [items, setItems] = useState<ProductCard[]>([]);
  useEffect(() => {
    const ids = recentIds().filter((id) => id !== exclude);
    if (!ids.length) return;
    api<Paged<ProductCard>>(`/catalog/products?ids=${ids.join(",")}&porPagina=12`)
      .then((r) => setItems(ids.map((id) => r.items.find((p) => p.id === id)).filter(Boolean) as ProductCard[]))
      .catch(() => {});
  }, [exclude]);
  if (items.length < 2) return null;
  return (
    <section className="container-x mt-20 lg:mt-28">
      <SectionHeader eyebrow="Tu historial" title="Vistos recientemente" />
      <ProductRail products={items} />
    </section>
  );
}
