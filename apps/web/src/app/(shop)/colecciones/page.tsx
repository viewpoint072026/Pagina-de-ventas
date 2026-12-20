import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { serverTry } from "@/lib/server";
import type { Collection } from "@/lib/types";

export const metadata: Metadata = { title: "Colecciones", description: "Explora nuestras colecciones de temporada.", alternates: { canonical: "/colecciones" } };
export const revalidate = 300;

export default async function CollectionsPage() {
  // En el build no hay API: la página se genera vacía y se regenera (ISR) al responder la API.
  const cols = await serverTry<Collection[]>("/catalog/collections", [], 300);
  return (
    <div className="container-x pt-10">
      <p className="eyebrow">Editorial</p>
      <h1 className="mt-2 text-4xl font-light tracking-tight sm:text-6xl">Colecciones</h1>
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {cols.map((c, i) => (
          <Link key={c.slug} href={`/colecciones/${c.slug}`} className="group relative block aspect-[4/5] overflow-hidden bg-ink md:aspect-[5/6]">
            {c.image && <Image src={c.image} alt={c.name} fill sizes="(max-width: 768px) 100vw, 50vw" priority={i < 2} className="object-cover opacity-85 transition-all duration-[1.2s] group-hover:scale-105 group-hover:opacity-100" />}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/85 to-transparent" />
            <div className="absolute inset-x-8 bottom-8 text-paper">
              <p className="text-[10px] uppercase tracking-[0.3em] text-steel-400">Colección 0{i + 1}</p>
              <h2 className="mt-2 text-3xl font-semibold">{c.name}</h2>
              <p className="mt-2 max-w-sm text-sm text-steel-300">{c.description}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]">Ver colección <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
