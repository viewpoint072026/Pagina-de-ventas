import type { Metadata } from "next";
import Link from "next/link";
import { ReviewCard } from "@/components/content/ReviewCard";
import { ReviewForm } from "@/components/content/ReviewForm";
import { Stars } from "@/components/content/Stars";
import { ExternalIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui/Section";
import { fill } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { resolveLocale } from "@/i18n/server";
import { formatRating, getReviews } from "@/lib/content";
import { cx } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ pagina?: string; page?: string; estrellas?: string; stars?: string }> };

const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const sp = await searchParams;
  const meta = await pageMetadata(lang, { path: "/resenas", title: t.reviews.title, description: t.reviews.lead });
  // Cada página de reseñas es su propia URL canónica; las filtradas por estrellas apuntan a la lista completa.
  const page = sp.estrellas ?? sp.stars ? 1 : int(sp.pagina ?? sp.page, 1, 500) ?? 1;
  if (page === 1) return meta;
  return { ...meta, title: `${t.reviews.title} · ${page}`, alternates: { canonical: `${localizePath("/resenas", lang)}?${lang === "en" ? "page" : "pagina"}=${page}` } };
}

/** Reseñas aprobadas con promedio, reparto por estrellas, filtro, paginación y formulario (entra por moderar). */
export default async function ReviewsPage({ params, searchParams }: Props) {
  const { lang, t } = await resolveLocale(params);
  const sp = await searchParams;
  const page = int(sp.pagina ?? sp.page, 1, 500) ?? 1;
  const rating = int(sp.estrellas ?? sp.stars, 1, 5);
  const [site, data] = await Promise.all([getSite(lang), getReviews(page, rating)]);
  const base = localizePath("/resenas", lang);
  const [pageKey, starsKey] = lang === "en" ? ["page", "stars"] : ["pagina", "estrellas"];
  const link = (p: number, r?: number) => {
    const q = new URLSearchParams();
    if (r) q.set(starsKey, String(r));
    if (p > 1) q.set(pageKey, String(p));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const max = Math.max(1, ...Object.values(data.distribution));

  return (
    <>
      <PageHeader title={t.reviews.title} lead={t.reviews.lead} />
      <div className="container-x section-y grid gap-12 lg:grid-cols-[320px_1fr] lg:gap-16">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="flex items-end gap-3">
            <span className="h-display text-6xl tabular-nums">{formatRating(data.average, lang)}</span>
            <span className="pb-2 text-muted">{t.reviews.outOf}</span>
          </div>
          <Stars value={data.average} size="h-5 w-5" label={fill(t.reviews.ratingLabel, { n: formatRating(data.average, lang) })} className="mt-2" />
          <p className="mt-1 text-sm text-muted">{fill(t.reviews.basedOn, { count: String(data.count) })}</p>

          <nav aria-label={t.reviews.filterLabel} className="mt-8 space-y-1.5">
            <Link href={link(1)} aria-current={!rating ? "true" : undefined} className={cx("block rounded-btn px-3 py-2 text-sm font-semibold", !rating ? "bg-fg text-bg" : "hover:bg-surface-2")}>
              {t.reviews.all} ({data.count})
            </Link>
            {[5, 4, 3, 2, 1].map((n) => {
              const count = data.distribution[String(n) as "1"];
              const active = rating === n;
              return (
                <Link key={n} href={link(1, n)} aria-current={active ? "true" : undefined} className={cx("grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3 rounded-btn px-3 py-2 text-sm", active ? "bg-fg text-bg" : "hover:bg-surface-2")}>
                  <span>{n === 1 ? t.reviews.oneStar : fill(t.reviews.stars, { n: String(n) })}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                    <span className="block h-full rounded-full bg-oro" style={{ width: `${(count / max) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums">{count}</span>
                </Link>
              );
            })}
          </nav>

          {site.googleReviewsUrl && (
            <a href={site.googleReviewsUrl} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm mt-8">
              {t.reviews.googleCta} <ExternalIcon className="h-4 w-4" />
              <span className="sr-only">({t.a11y.externalLink})</span>
            </a>
          )}
        </aside>

        <div>
          {data.items.length ? (
            <div className="grid gap-6 md:grid-cols-2">
              {data.items.map((r) => (
                <ReviewCard key={r.id} review={r} lang={lang} t={t} restaurant={site.name} />
              ))}
            </div>
          ) : (
            <p className="text-muted">{t.reviews.empty}</p>
          )}

          {data.pages > 1 && (
            <nav aria-label={fill(t.reviews.page, { page: String(data.page), pages: String(data.pages) })} className="mt-10 flex items-center justify-between gap-4">
              {data.page > 1 ? (
                <Link href={link(data.page - 1, rating)} className="btn-outline btn-sm" rel="prev">
                  {t.reviews.prev}
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted">{fill(t.reviews.page, { page: String(data.page), pages: String(data.pages) })}</span>
              {data.page < data.pages ? (
                <Link href={link(data.page + 1, rating)} className="btn-outline btn-sm" rel="next">
                  {t.reviews.next}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}

          <section id="escribir" className="mt-20 scroll-mt-28">
            <p className="eyebrow mb-3">{t.reviews.writeEyebrow}</p>
            <h2 className="h-display text-3xl sm:text-4xl">{t.reviews.writeTitle}</h2>
            <p className="mt-3 mb-8 max-w-xl leading-relaxed text-muted">{t.reviews.writeLead}</p>
            <ReviewForm />
          </section>
        </div>
      </div>
    </>
  );
}
