import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { FavoriteButton } from "@/components/account/FavoriteButton";
import { DishCard, DishTags } from "@/components/menu/DishCard";
import { DishImage } from "@/components/menu/DishImage";
import { BagIcon, CalendarIcon, ChevronRight, ClockIcon, HeartIcon, PinIcon } from "@/components/icons";
import { LOCALES } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { resolveLocale } from "@/i18n/server";
import { formatCop } from "@/lib/format";
import type { DishDetail } from "@/lib/menu";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { dishJsonLd } from "@/lib/menu-jsonld";
import { getDish, getDishSlugs } from "@/lib/menu-server";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site-server";

/** Cada plato tiene su página (posicionamiento en Google). Se regenera cada minuto; los platos nuevos se generan al primer visitante. */
export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getDishSlugs();
  return LOCALES.flatMap((lang) => slugs.map(({ slug }) => ({ lang, slug })));
}

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const { slug } = await params;
  const dish = await getDish(slug, lang);
  if (!dish) return { title: t.notFound.title, robots: { index: false } };
  const title = fill(t.menu.dishTitle, { name: dish.name, category: dish.category.name });
  return pageMetadata(lang, { path: `/plato/${dish.slug}`, title, description: dish.description, image: dish.image ? { url: dish.image, alt: dish.name } : null });
}

function optionsRule(g: DishDetail["modifierGroups"][number], t: Dictionary) {
  if (g.minSelect === 0) return g.maxSelect === 1 ? t.menu.optionsOptional : `${t.menu.optionsOptional} · ${fill(t.menu.optionsUpTo, { n: String(g.maxSelect) })}`;
  if (g.minSelect === g.maxSelect) return fill(t.menu.optionsChoose, { n: String(g.minSelect) });
  return fill(t.menu.optionsRange, { min: String(g.minSelect), max: String(g.maxSelect) });
}

export default async function DishPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const { slug } = await params;
  const [dish, site] = await Promise.all([getDish(slug, lang), getSite(lang)]);
  if (!dish) notFound();

  const prices = Object.values(dish.prices);
  const minPrice = Math.min(dish.price, ...prices);
  const canOrder = site.modules.delivery || site.modules.pickup;
  const popular = dish.tags.includes("MAS_PEDIDO");
  const menuHref = localizePath("/menu", lang);

  return (
    <>
      <JsonLd data={dishJsonLd(dish, lang)} />
      <JsonLd data={breadcrumbJsonLd([{ name: t.menu.title, path: "/menu" }, { name: dish.name, path: `/plato/${dish.slug}` }], lang)} />
      <nav aria-label={lang === "en" ? "Breadcrumb" : "Ruta de navegación"} className="container-x pt-6 text-[13px] text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href={menuHref} className="hover:text-fg">{t.menu.title}</Link></li>
          <li aria-hidden><ChevronRight className="h-3.5 w-3.5" /></li>
          <li><Link href={`${menuHref}#cat-${dish.category.slug}`} className="hover:text-fg">{dish.category.name}</Link></li>
          <li aria-hidden><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="text-fg">{dish.name}</li>
        </ol>
      </nav>

      <article className="container-x grid gap-10 py-8 lg:grid-cols-2 lg:gap-16 lg:py-12">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-surface-2 lg:sticky lg:top-28 lg:aspect-square lg:self-start">
          <DishImage src={dish.image} alt={dish.name} sizes="(min-width: 1024px) 50vw, 100vw" priority />
          {dish.isDishOfMonth && <span className="absolute top-4 left-4 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary">{t.menu.dishOfMonth}</span>}
        </div>

        <div>
          <p className="eyebrow mb-3">{dish.category.name}</p>
          <h1 className="h-display text-4xl sm:text-5xl">{dish.name}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <p className="h-display text-3xl tabular-nums">
              {minPrice < dish.price && <span className="mr-1.5 text-base text-muted">{t.menu.priceFrom}</span>}
              {formatCop(minPrice)}
            </p>
            {popular && (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                <HeartIcon className="h-4 w-4 fill-current" /> {t.tags.popular}
              </span>
            )}
          </div>
          <p className="mt-6 text-lg leading-relaxed text-muted">{dish.description}</p>
          <DishTags dish={dish} className="mt-5" />

          <div className="mt-8 flex flex-wrap gap-3">
            {canOrder && !dish.soldOut && (
              <Link href={`${localizePath("/pedidos", lang)}?plato=${dish.slug}`} className="btn-primary">
                <BagIcon className="h-4 w-4" /> {t.menu.orderThis}
              </Link>
            )}
            {site.modules.reservations && (
              <Link href={localizePath("/reservas", lang)} className={canOrder && !dish.soldOut ? "btn-outline" : "btn-primary"}>
                <CalendarIcon className="h-4 w-4" /> {t.actions.reserveTable}
              </Link>
            )}
            <FavoriteButton slug={dish.slug} name={dish.name} withLabel />
          </div>

          <dl className="mt-10 grid gap-x-8 gap-y-5 border-t border-line pt-8 sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-1.5 text-[13px] font-semibold"><ClockIcon className="h-4 w-4" /> {t.menu.servedIn}</dt>
              <dd className="mt-1 text-muted">{dish.services.length ? dish.services.map((s) => t.menu.services[s]).join(" · ") : t.menu.allDay}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-[13px] font-semibold"><PinIcon className="h-4 w-4" /> {t.menu.availableAt}</dt>
              <dd className="mt-1 text-muted">
                {dish.availableAt.map((l) => (
                  <span key={l.slug} className="block">
                    {l.name}
                    {dish.prices[l.slug] != null && dish.prices[l.slug] !== dish.price && <span className="tabular-nums"> · {formatCop(dish.prices[l.slug])}</span>}
                  </span>
                ))}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[13px] font-semibold">{t.menu.allergensTitle}</dt>
              <dd className="mt-1 text-muted">
                {dish.allergens.length ? dish.allergens.map((a) => t.menu.allergens[a]).join(", ") : t.menu.noAllergens}
                {dish.calories != null && <span className="block pt-1">{fill(t.menu.calories, { n: String(dish.calories) })}</span>}
                <span className="mt-2 block text-[13px]">{t.menu.allergenNote}</span>
              </dd>
            </div>
          </dl>

          {dish.modifierGroups.length > 0 && (
            <section className="mt-10 border-t border-line pt-8" aria-labelledby="opciones">
              <h2 id="opciones" className="h-display text-2xl">{t.menu.options}</h2>
              <div className="mt-5 space-y-6">
                {dish.modifierGroups.map((g) => (
                  <div key={g.name}>
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">{g.name}</span>
                      <span className="text-[12px] text-muted">{optionsRule(g, t)}</span>
                    </p>
                    <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-surface">
                      {g.options.map((o) => (
                        <li key={o.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                          <span>{o.name}</span>
                          <span className="text-muted tabular-nums">{o.priceDelta > 0 ? `+ ${formatCop(o.priceDelta)}` : t.menu.included}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          <Link href={menuHref} className="mt-10 inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">
            ← {t.menu.backToMenu}
          </Link>
        </div>
      </article>

      {dish.related.length > 0 && (
        <section className="border-t border-line bg-surface-2/40">
          <div className="container-x py-14 lg:py-20">
            <h2 className="h-display mb-8 text-3xl sm:text-4xl">{t.menu.related}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {dish.related.map((d) => (
                <DishCard key={d.slug} dish={d} variant="photo" />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
