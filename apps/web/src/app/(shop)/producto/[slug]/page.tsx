import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SectionHeader } from "@/components/layout/Section";
import { Accordion } from "@/components/product/Accordion";
import { BuyBox } from "@/components/product/BuyBox";
import { Gallery } from "@/components/product/Gallery";
import { Price } from "@/components/product/Price";
import { ProductRail } from "@/components/product/ProductRail";
import { Stars } from "@/components/product/Rating";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { Reviews } from "@/components/product/Reviews";
import { ReturnIcon, ShieldIcon, TruckIcon } from "@/components/icons";
import { formatCop } from "@/lib/format";
import { serverGet } from "@/lib/server";
import { SITE } from "@/lib/site";
import type { ProductCard, ProductDetail } from "@/lib/types";

type Data = { product: ProductDetail; related: ProductCard[]; ratingDistribution: { rating: number; count: number }[] };
const GENDER_LABEL = { HOMBRE: "Hombre", MUJER: "Mujer", UNISEX: "Unisex" } as const;

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { product: p } = await serverGet<Data>(`/catalog/products/${encodeURIComponent(slug)}`);
  return {
    // La plantilla del layout ya añade el nombre de la tienda: no repetirlo si la marca es la casa.
    title: p.brand.name === SITE.name ? p.name : `${p.name} · ${p.brand.name}`,
    description: `${p.description.slice(0, 150)} ${formatCop(p.price)}.`,
    alternates: { canonical: `/producto/${p.slug}` },
    openGraph: { title: p.name, description: p.description.slice(0, 200), images: p.images.slice(0, 1).map((i) => ({ url: i.url, width: 1200, height: 1500, alt: i.alt })) },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { product: p, related, ratingDistribution } = await serverGet<Data>(`/catalog/products/${encodeURIComponent(slug)}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    image: p.images.map((i) => i.url),
    sku: p.variants[0]?.sku,
    brand: { "@type": "Brand", name: p.brand.name },
    category: p.category.name,
    ...(p.ratingCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.ratingAvg, reviewCount: p.ratingCount } } : {}),
    offers: {
      "@type": "Offer",
      url: `${SITE.url}/producto/${p.slug}`,
      priceCurrency: "COP",
      price: p.price,
      availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="container-x pt-6 lg:pt-8">
        <Breadcrumbs
          items={[
            { label: "Inicio", href: "/" },
            { label: GENDER_LABEL[p.gender], href: `/tienda?genero=${p.gender.toLowerCase()}` },
            { label: p.category.name, href: `/tienda?categoria=${p.category.slug}` },
            { label: p.name },
          ]}
        />
        <div className="mt-6 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
          <Gallery images={p.images} name={p.name} />
          <div className="lg:sticky lg:top-28 lg:self-start">
            <div className="flex flex-wrap items-center gap-2">
              {p.isNew && <span className="badge bg-ink text-paper">Nuevo</span>}
              {p.discountPercent > 0 && <span className="badge bg-sale text-white">Oferta -{p.discountPercent}%</span>}
              {p.isFeatured && <span className="badge border border-ink">Destacado</span>}
              {p.isDemo && <span className="badge border border-dashed border-steel-400 text-mute" title="Producto de demostración: será reemplazado por el catálogo real">Demo</span>}
            </div>
            <Link href={`/tienda?marca=${p.brand.slug}`} className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.24em] text-mute hover:text-ink">
              {p.brand.name}
            </Link>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{p.name}</h1>
            {p.ratingCount > 0 && (
              <a href="#resenas" className="mt-3 flex items-center gap-2 text-xs text-mute hover:text-ink">
                <Stars value={p.ratingAvg} /> {p.ratingAvg.toFixed(1)} · {p.ratingCount} reseñas
              </a>
            )}
            <div className="mt-5">
              <Price price={p.price} compareAtPrice={p.compareAtPrice} discountPercent={p.discountPercent} size="lg" />
              <p className="mt-1 text-xs text-mute">IVA incluido. Paga con tarjeta, PSE o contra entrega.</p>
            </div>
            <p className="mt-6 text-[15px] leading-relaxed text-ink/80">{p.description}</p>
            <div className="mt-8">
              <BuyBox product={p} />
            </div>
            <ul className="mt-8 grid gap-3 border-y border-line py-5 text-xs">
              <li className="flex items-center gap-3">
                <TruckIcon className="h-5 w-5" /> Envío gratis desde {formatCop(250000)} · Express 1–2 días en ciudades principales
              </li>
              <li className="flex items-center gap-3">
                <ReturnIcon className="h-5 w-5" /> Cambios y devoluciones gratis durante 30 días
              </li>
              <li className="flex items-center gap-3">
                <ShieldIcon className="h-5 w-5" /> Pago 100% seguro. No guardamos datos de tu tarjeta
              </li>
            </ul>
            <div className="mt-6">
              <Accordion
                items={[
                  {
                    title: "Detalles y cuidados",
                    open: true,
                    content: (
                      <ul className="list-disc space-y-1 pl-5">
                        {p.details.map((d) => (
                          <li key={d}>{d}</li>
                        ))}
                        <li>Referencia: {p.variants[0]?.sku.split("-").slice(0, -2).join("-")}</li>
                      </ul>
                    ),
                  },
                  {
                    title: "Envíos",
                    content: (
                      <p>
                        Despachamos en 24 horas hábiles. Envío estándar (3–5 días hábiles) a todo el país, gratis desde {formatCop(250000)}. Express (1–2 días hábiles) en Bogotá, Medellín, Cali, Barranquilla y otras ciudades principales. También puedes recoger gratis en nuestro showroom.
                      </p>
                    ),
                  },
                  {
                    title: "Cambios y devoluciones",
                    content: (
                      <p>
                        Tienes 30 días para cambiar o devolver tu prenda sin uso y con etiquetas. El primer cambio es gratis. También puedes ejercer tu derecho de retracto en los 5 días hábiles siguientes a la entrega.{" "}
                        <Link className="underline" href="/ayuda/cambios-y-devoluciones">
                          Ver política completa
                        </Link>
                        .
                      </p>
                    ),
                  },
                  ...(p.brand.description ? [{ title: `Sobre ${p.brand.name}`, content: <p>{p.brand.description}</p> }] : []),
                ]}
              />
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <SectionHeader eyebrow="Completa el look" title="Productos relacionados" href={`/tienda?categoria=${p.category.slug}`} />
          <ProductRail products={related} />
        </section>
      )}

      <Reviews slug={p.slug} ratingAvg={p.ratingAvg} ratingCount={p.ratingCount} distribution={ratingDistribution} />
      <RecentlyViewed exclude={p.id} />
    </>
  );
}
