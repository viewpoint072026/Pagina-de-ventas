import type { Metadata } from "next";
import Image from "next/image";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { Breadcrumbs } from "@/components/layout/Section";
import { serverGet } from "@/lib/server";
import type { Collection, Paged, ProductCard } from "@/lib/types";

export const revalidate = 120;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = await serverGet<Collection>(`/catalog/collections/${encodeURIComponent(slug)}`);
  return { title: `Colección ${c.name}`, description: c.description ?? undefined, alternates: { canonical: `/colecciones/${c.slug}` } };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [c, data] = await Promise.all([
    serverGet<Collection>(`/catalog/collections/${encodeURIComponent(slug)}`),
    serverGet<Paged<ProductCard>>(`/catalog/products?coleccion=${encodeURIComponent(slug)}&porPagina=12`),
  ]);
  return (
    <>
      <section className="relative h-[52vh] min-h-[380px] overflow-hidden bg-ink">
        {c.image && <Image src={c.image} alt={c.name} fill priority sizes="100vw" className="object-cover opacity-70" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 to-transparent" />
        <div className="container-x relative flex h-full flex-col justify-end pb-12 text-paper">
          <p className="eyebrow text-steel-300">Colección</p>
          <h1 className="mt-2 text-4xl font-light tracking-tight sm:text-6xl">{c.name}</h1>
          <p className="mt-3 max-w-xl text-steel-300">{c.description}</p>
        </div>
      </section>
      <div className="container-x pt-8">
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Colecciones", href: "/colecciones" }, { label: c.name }]} />
        <div className="mt-8">
          <ProductGrid initial={data} query={`coleccion=${encodeURIComponent(slug)}&porPagina=12`} />
        </div>
      </div>
    </>
  );
}
