import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogToolbar, FilterSidebar } from "@/components/catalog/Filters";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { Breadcrumbs } from "@/components/layout/Section";
import { serverGet } from "@/lib/server";
import type { Facets, Paged, ProductCard } from "@/lib/types";

type SP = Record<string, string | string[] | undefined>;
const KEYS = ["q", "categoria", "genero", "marca", "coleccion", "talla", "color", "min", "max", "disponible", "valoracion", "etiqueta", "orden", "pagina"];

const CAT_NAMES: Record<string, string> = {
  camisetas: "Camisetas", camisas: "Camisas", pantalones: "Pantalones", jeans: "Jeans", chaquetas: "Chaquetas", sudaderas: "Sudaderas", calzado: "Calzado", accesorios: "Accesorios",
};

function toQuery(sp: SP) {
  const q = new URLSearchParams();
  for (const k of KEYS) {
    const v = sp[k];
    if (typeof v === "string" && v) q.set(k, v.slice(0, 200));
  }
  return q;
}

function heading(sp: SP) {
  const g = typeof sp.genero === "string" ? sp.genero : "";
  const c = typeof sp.categoria === "string" && !sp.categoria.includes(",") ? CAT_NAMES[sp.categoria] : "";
  const tag = sp.etiqueta === "oferta" ? "Ofertas" : sp.etiqueta === "nuevo" ? "Novedades" : sp.etiqueta === "destacado" ? "Destacados" : "";
  const gender = g === "mujer" ? "Mujer" : g === "hombre" ? "Hombre" : g === "unisex" ? "Unisex" : "";
  if (typeof sp.q === "string" && sp.q) return `Resultados para “${sp.q}”`;
  return [tag || c, gender && (tag || c ? `· ${gender}` : gender)].filter(Boolean).join(" ") || "Toda la tienda";
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const title = heading(sp);
  const canonical = new URLSearchParams();
  for (const k of ["genero", "categoria"]) if (typeof sp[k] === "string") canonical.set(k, sp[k] as string);
  return {
    title,
    description: `${title}: compra ropa y accesorios con envío a toda Colombia, cambios gratis y pagos seguros.`,
    alternates: { canonical: `/tienda${canonical.size ? `?${canonical}` : ""}` },
    robots: sp.q || sp.color || sp.talla || sp.min ? { index: false, follow: true } : undefined,
  };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const query = toQuery(sp);
  query.set("porPagina", "12");
  const qs = query.toString();
  const [data, facets] = await Promise.all([serverGet<Paged<ProductCard>>(`/catalog/products?${qs}`, { revalidate: 30 }), serverGet<Facets>(`/catalog/facets?${qs}`, { revalidate: 60 })]);
  const listQuery = new URLSearchParams(qs);
  listQuery.delete("pagina");

  return (
    <div className="container-x pt-8 lg:pt-10">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Tienda", href: "/tienda" }, ...(heading(sp) !== "Toda la tienda" ? [{ label: heading(sp) }] : [])]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">{heading(sp)}</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[250px_1fr]">
        <Suspense>
          <FilterSidebar facets={facets} />
        </Suspense>
        <div>
          <Suspense>
            <CatalogToolbar facets={facets} total={data.total} />
          </Suspense>
          <div className="mt-8">
            {data.items.length === 0 ? (
              <div className="flex flex-col items-center gap-4 border border-dashed border-line py-24 text-center">
                <p className="text-lg font-medium">No encontramos productos con esos filtros</p>
                <p className="max-w-sm text-sm text-mute">Prueba quitando algún filtro o busca con otras palabras.</p>
                <Link href="/tienda" className="btn-outline mt-2">
                  Ver toda la tienda
                </Link>
              </div>
            ) : (
              <ProductGrid initial={data} query={listQuery.toString()} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
