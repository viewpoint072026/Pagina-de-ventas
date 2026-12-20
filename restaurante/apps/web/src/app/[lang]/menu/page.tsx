import type { Metadata } from "next";
import Link from "next/link";
import { DishCard, DishTags } from "@/components/menu/DishCard";
import { DishImage } from "@/components/menu/DishImage";
import { MenuBrowser } from "@/components/menu/MenuBrowser";
import { MenuUnavailable } from "@/components/menu/MenuUnavailable";
import { TastingMenuSection } from "@/components/menu/TastingMenuSection";
import { ArrowRight } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui/Section";
import { localizePath } from "@/i18n/routes";
import { alternates, resolveLocale } from "@/i18n/server";
import { formatCop } from "@/lib/format";
import { jsonLdString, menuJsonLd } from "@/lib/menu-jsonld";
import { getMenu } from "@/lib/menu-server";
import { getSite } from "@/lib/site-server";

/** La carta se regenera cada minuto (ISR): los cambios del panel aparecen en máximo ese tiempo. */
export const revalidate = 60;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const menu = await getMenu(lang);
  const image = menu?.categories.find((c) => c.image)?.image;
  return {
    title: t.menu.title,
    description: t.menu.lead,
    alternates: alternates("/menu", lang),
    openGraph: { title: t.menu.title, description: t.menu.lead, ...(image && { images: [{ url: image }] }) },
  };
}

/** Carta pública: destacados, carta interactiva con filtros y menú de degustación. */
export default async function MenuPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const [menu, site] = await Promise.all([getMenu(lang), getSite(lang)]);

  if (!menu || !menu.categories.length) {
    return (
      <>
        <PageHeader eyebrow={t.menu.eyebrow} title={t.menu.title} lead={t.menu.lead} />
        <MenuUnavailable t={t} site={site} />
      </>
    );
  }

  const dishes = menu.categories.flatMap((c) => c.dishes);
  const dishOfMonth = dishes.find((d) => d.slug === menu.dishOfMonth);
  const popular = menu.popular.map((slug) => dishes.find((d) => d.slug === slug)).filter((d) => d && d.slug !== menu.dishOfMonth).slice(0, 4) as typeof dishes;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(menuJsonLd(menu, site.name, lang, t.menu.title)) }} />
      <PageHeader eyebrow={t.menu.eyebrow} title={t.menu.title} lead={t.menu.lead} />

      {(dishOfMonth || popular.length > 0) && (
        <section className="section-y !pb-0">
          <div className="container-x">
            {dishOfMonth && (
              <article className="group card relative mb-14 grid overflow-hidden md:grid-cols-2">
                <div className="relative aspect-[16/9] bg-surface-2 sm:aspect-[4/3] md:aspect-auto md:min-h-[360px]">
                  <DishImage src={dishOfMonth.image} alt={dishOfMonth.name} sizes="(min-width: 768px) 50vw, 100vw" priority className="transition-transform duration-[1.2s] group-hover:scale-105" />
                </div>
                <div className="flex flex-col justify-center p-8 lg:p-12">
                  <p className="eyebrow mb-3">{t.menu.dishOfMonth}</p>
                  <p className="-mt-1 mb-3 text-sm text-muted">{t.menu.dishOfMonthLead}</p>
                  <h2 className="h-display text-3xl sm:text-4xl">
                    <Link href={localizePath(`/plato/${dishOfMonth.slug}`, lang)} className="after:absolute after:inset-0">{dishOfMonth.name}</Link>
                  </h2>
                  <p className="mt-4 leading-relaxed text-muted">{dishOfMonth.description}</p>
                  <DishTags dish={dishOfMonth} className="mt-4" />
                  <p className="mt-6 flex items-center justify-between gap-4">
                    <span className="h-display text-3xl tabular-nums">{formatCop(dishOfMonth.price)}</span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </p>
                </div>
              </article>
            )}
            {popular.length > 0 && (
              <>
                <SectionHeader title={t.menu.popularTitle} lead={t.menu.popularLead} className="!mb-8" />
                {/* En el celular, carrusel horizontal para no empujar la carta hacia abajo. */}
                <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-4">
                  {popular.map((d) => (
                    <div key={d.slug} className="flex w-[72%] shrink-0 snap-start sm:w-auto">
                      <DishCard dish={{ ...d, popular: true }} variant="photo" />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <div className="mt-14 lg:mt-20">
        <MenuBrowser menu={menu} />
      </div>

      {menu.tastingMenus.map((m) => (
        <TastingMenuSection key={m.slug} menu={m} lang={lang} t={t} reservations={site.modules.reservations} />
      ))}
    </>
  );
}
