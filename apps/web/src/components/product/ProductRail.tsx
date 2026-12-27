"use client";

import { useRef } from "react";
import type { ProductCard as P } from "@/lib/types";
import { ChevronLeft, ChevronRight } from "../icons";
import { ProductCard } from "./ProductCard";

/** Carrusel horizontal con desplazamiento nativo (táctil) y flechas en escritorio. */
export function ProductRail({ products }: { products: P[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="relative">
      <div ref={ref} className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 sm:-mx-6 sm:gap-6 sm:px-6 lg:mx-0 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} className="w-[62%] shrink-0 snap-start sm:w-[38%] lg:w-[calc(25%-18px)]" />
        ))}
      </div>
      <div className="pointer-events-none absolute -top-16 right-0 hidden gap-2 lg:flex">
        <button onClick={() => scroll(-1)} className="pointer-events-auto flex h-10 w-10 items-center justify-center border border-line bg-white hover:border-ink" aria-label="Anterior">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button onClick={() => scroll(1)} className="pointer-events-auto flex h-10 w-10 items-center justify-center border border-line bg-white hover:border-ink" aria-label="Siguiente">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
