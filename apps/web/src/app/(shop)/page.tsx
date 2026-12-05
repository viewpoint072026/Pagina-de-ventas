import Image from "next/image";
import Link from "next/link";
import { SectionHeader } from "@/components/layout/Section";
import { NewsletterForm } from "@/components/layout/Newsletter";
import { ProductRail } from "@/components/product/ProductRail";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { ArrowRight, CardIcon, ChatIcon, ReturnIcon, TruckIcon } from "@/components/icons";
import { serverTry } from "@/lib/server";
import { SITE } from "@/lib/site";
import type { Home } from "@/lib/types";

const HERO = "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&q=80&fit=crop&w=2400&h=1400";
const SALE_IMG = "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&q=80&fit=crop&w=1600&h=1000";
const EMPTY: Home = { featured: [], newArrivals: [], bestSellers: [], onSale: [], categories: [], collections: [], brands: [] };

export const revalidate = 60;

export default async function HomePage() {
  const home = await serverTry<Home>("/catalog/home", EMPTY);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: SITE.name,
    url: SITE.url,
    email: SITE.email,
    address: { "@type": "PostalAddress", streetAddress: SITE.address, addressCountry: "CO" },
    potentialAction: { "@type": "SearchAction", target: `${SITE.url}/tienda?q={search_term_string}`, "query-input": "required name=search_term_string" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Banner principal */}
      <section className="relative h-[78vh] min-h-[520px] overflow-hidden bg-ink lg:h-[88vh]">
        <Image src={HERO} alt="Colección de temporada en un estudio de moda" fill priority sizes="100vw" className="object-cover opacity-80 animate-fade-in" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-ink/10" />
        <div className="container-x relative flex h-full flex-col justify-end pb-14 lg:pb-20">
          <p className="eyebrow mb-5 text-steel-300 animate-fade-up">Colección Otoño — Invierno 2026</p>
          <h1 className="max-w-4xl text-[40px] font-light leading-[1.02] tracking-tight text-white animate-fade-up sm:text-6xl lg:text-[88px]" style={{ animationDelay: "120ms" }}>
            Forma pura.
            <br />
            <span className="metal-text font-semibold">Materia precisa.</span>
          </h1>
          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-steel-300 animate-fade-up" style={{ animationDelay: "240ms" }}>
            Prendas esenciales con tejidos de alta calidad y siluetas contemporáneas. Diseñadas para durar, hechas para moverse contigo.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 animate-fade-up" style={{ animationDelay: "360ms" }}>
            <Link href="/tienda?genero=mujer" className="btn-light">
              Comprar mujer
            </Link>
            <Link href="/tienda?genero=hombre" className="btn-ghost-light">
              Comprar hombre
            </Link>
          </div>
        </div>
        <div className="absolute bottom-6 right-6 hidden items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-steel-400 lg:flex">
          <span className="h-px w-14 bg-steel-400/60" /> Desliza
        </div>
      </section>

      {/* Confianza */}
      <section className="border-b border-line bg-white">
        <div className="container-x grid grid-cols-2 gap-6 py-7 lg:grid-cols-4">
          {[
            [TruckIcon, "Envíos a toda Colombia", "Gratis desde $250.000"],
            [ReturnIcon, "Cambios gratis", "Hasta 30 días después"],
            [CardIcon, "Pagos seguros", "Wompi, Mercado Pago, PayU, PSE"],
            [ChatIcon, "Asesoría personal", "Por WhatsApp y correo"],
          ].map(([Icon, t, s]) => {
            const I = Icon as typeof TruckIcon;
            return (
              <div key={t as string} className="flex items-center gap-3.5">
                <I className="h-6 w-6 shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold">{t as string}</p>
                  <p className="text-xs text-mute">{s as string}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Categorías */}
      {home.categories.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <SectionHeader eyebrow="Explora" title="Categorías principales" href="/tienda" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {home.categories.map((c, i) => (
              <Link key={c.slug} href={`/tienda?categoria=${c.slug}`} className="group relative block aspect-[3/4] overflow-hidden bg-bone">
                {c.image && <Image src={c.image} alt={c.name} fill sizes="(max-width: 768px) 50vw, 25vw" priority={i < 4} className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-105" />}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                <div className="absolute inset-x-4 bottom-4 flex items-end justify-between text-white sm:inset-x-5 sm:bottom-5">
                  <div>
                    <p className="text-lg font-semibold tracking-tight sm:text-xl">{c.name}</p>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-steel-300">{c.count} productos</p>
                  </div>
                  <ArrowRight className="h-5 w-5 -translate-x-2 opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Destacados */}
      {home.featured.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <SectionHeader eyebrow="Selección del estudio" title="Productos destacados" href="/tienda?etiqueta=destacado" />
          <ProductRail products={home.featured} />
        </section>
      )}

      {/* Nuevas colecciones */}
      {home.collections.length > 0 && (
        <section className="mt-20 bg-ink py-20 text-paper lg:mt-28 lg:py-28">
          <div className="container-x">
            <div className="mb-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <p className="eyebrow mb-2 text-steel-500">Nuevas colecciones</p>
                <h2 className="text-3xl font-light tracking-tight sm:text-5xl">
                  Historias en <span className="metal-text font-semibold">tres tiempos</span>
                </h2>
              </div>
              <Link href="/colecciones" className="link-underline text-[11px] font-semibold uppercase tracking-[0.2em] text-steel-300">
                Todas las colecciones
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {home.collections.map((c, i) => (
                <Link key={c.slug} href={`/colecciones/${c.slug}`} className={`group relative block overflow-hidden bg-ink-3 ${i === 0 ? "aspect-[4/5] md:row-span-1" : "aspect-[4/5]"}`}>
                  {c.image && <Image src={c.image} alt={c.name} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover opacity-85 transition-all duration-[1.2s] group-hover:scale-105 group-hover:opacity-100" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
                  <div className="absolute inset-x-6 bottom-6">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-steel-400">0{i + 1}</p>
                    <p className="mt-1 text-2xl font-semibold">{c.name}</p>
                    <p className="mt-1 text-sm text-steel-300">{c.description}</p>
                    <span className="mt-4 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]">
                      Descubrir <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Novedades */}
      {home.newArrivals.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <SectionHeader eyebrow="Recién llegados" title="Novedades" href="/tienda?etiqueta=nuevo&orden=novedades" />
          <ProductRail products={home.newArrivals} />
        </section>
      )}

      {/* Más vendidos */}
      {home.bestSellers.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <SectionHeader eyebrow="Los favoritos de la comunidad" title="Más vendidos" href="/tienda?orden=popularidad" />
          <ProductRail products={home.bestSellers} />
        </section>
      )}

      {/* Ofertas */}
      {home.onSale.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <div className="relative mb-10 overflow-hidden bg-ink">
            <Image src={SALE_IMG} alt="" fill sizes="100vw" className="object-cover opacity-40" />
            <div className="relative flex flex-col items-start gap-5 px-6 py-14 text-paper sm:px-12 lg:flex-row lg:items-center lg:justify-between lg:py-16">
              <div>
                <p className="eyebrow text-steel-300">Ofertas y descuentos</p>
                <p className="mt-2 text-3xl font-light tracking-tight sm:text-5xl">
                  Hasta <span className="font-semibold">30% off</span> en piezas seleccionadas
                </p>
                <p className="mt-3 text-sm text-steel-300">
                  Y 10% adicional en tu primera compra con el cupón <strong className="text-paper">BIENVENIDA10</strong>.
                </p>
              </div>
              <Link href="/tienda?etiqueta=oferta" className="btn-light shrink-0">
                Ver ofertas
              </Link>
            </div>
          </div>
          <ProductRail products={home.onSale} />
        </section>
      )}

      {/* Marcas */}
      {home.brands.length > 0 && (
        <section className="container-x mt-20 lg:mt-28">
          <SectionHeader eyebrow="Casas que confeccionan con nosotros" title="Nuestras marcas" />
          <div className="grid grid-cols-2 border-l border-t border-line sm:grid-cols-3 lg:grid-cols-6">
            {home.brands.map((b) => (
              <Link key={b.slug} href={`/tienda?marca=${b.slug}`} title={b.description ?? b.name} className="group flex h-32 items-center justify-center border-b border-r border-line bg-white px-4 text-center transition-colors hover:bg-ink">
                <span className="font-display text-[13px] font-bold uppercase tracking-[0.22em] text-ink transition-colors group-hover:text-paper">{b.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed />

      {/* Newsletter */}
      <section className="container-x mt-20 lg:mt-28">
        <div className="grid items-center gap-10 border border-line bg-white px-6 py-14 sm:px-12 lg:grid-cols-2">
          <div>
            <p className="eyebrow mb-3">Newsletter</p>
            <h2 className="text-3xl font-light tracking-tight sm:text-4xl">
              Acceso anticipado a <span className="font-semibold">lanzamientos</span> y ventas privadas.
            </h2>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}
