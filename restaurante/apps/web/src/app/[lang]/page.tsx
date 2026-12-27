import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GalleryGrid } from "@/components/content/GalleryGrid";
import { DishCard } from "@/components/content/DishCard";
import { LocationCard } from "@/components/content/LocationCard";
import { NewsletterForm } from "@/components/content/NewsletterForm";
import { ReviewCard } from "@/components/content/ReviewCard";
import { Stars } from "@/components/content/Stars";
import { ActionButtons } from "@/components/layout/ActionButtons";
import { OpenStatus } from "@/components/layout/OpenStatus";
import { ArrowRight, CalendarIcon, ClockIcon, CoffeeIcon, FlameIcon, MoonIcon, PhoneIcon, PinIcon, SunIcon, WhatsAppIcon } from "@/components/icons";
import { DishTag } from "@/components/ui/DishTag";
import { SectionHeader } from "@/components/ui/Section";
import type { Locale } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { resolveLocale } from "@/i18n/server";
import { formatDate, formatRating, getHome, TAG_KEYS, type HomeContent } from "@/lib/content";
import { formatCop } from "@/lib/format";
import { bogotaDate, formatShifts, shiftsOn } from "@/lib/hours";
import { DEMO_IMAGES, SHARE_IMAGE } from "@/lib/images";
import { restaurantJsonLd, websiteJsonLd } from "@/lib/jsonld";
import { menuPriceRange } from "@/lib/menu-jsonld";
import { getMenu } from "@/lib/menu-server";
import { pageMetadata } from "@/lib/seo";
import { mainLocation, mapsHref, telHref, whatsappHref, type SiteData } from "@/lib/site";
import { getSite } from "@/lib/site-server";
import { THEME_CONFIG, type HomeSection } from "@/lib/themes";

const MOMENTS = [
  { img: DEMO_IMAGES.cafe, Icon: CoffeeIcon },
  { img: DEMO_IMAGES.lunch, Icon: SunIcon },
  { img: DEMO_IMAGES.dinner, Icon: MoonIcon },
];

type Ctx = { lang: Locale; t: Dictionary; site: SiteData; home: HomeContent; href: (p: string) => string };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  return pageMetadata(lang, { path: "/", title: `${site.name} · ${site.tagline || t.meta.tagline}`, description: site.description || t.meta.description, absolute: true });
}

/**
 * Inicio. Las secciones y su orden salen del tema (THEME_CONFIG.homeSections): el casual empieza
 * por horario y plato del mes, el gourmet por la historia y la degustación, la comida rápida por
 * los más pedidos y el café por el menú. Las secciones sin datos (p. ej. sin eventos) no se pintan.
 */
export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await resolveLocale(params);
  const [site, home, menu] = await Promise.all([getSite(lang), getHome(lang), getMenu(lang)]);
  const ctx: Ctx = { lang, t, site, home, href: (p) => localizePath(p, lang) };
  return (
    <>
      <JsonLd data={websiteJsonLd(site, lang)} />
      <JsonLd data={restaurantJsonLd(site, mainLocation(site), lang, { image: SHARE_IMAGE, priceRange: menuPriceRange(menu) })} />
      {THEME_CONFIG[site.theme].homeSections.map((s) => <SectionSwitch key={s} section={s} ctx={ctx} />)}
    </>
  );
}

function SectionSwitch({ section, ctx }: { section: HomeSection; ctx: Ctx }) {
  switch (section) {
    case "hero":
      return <Hero {...ctx} />;
    case "info":
      return <Info {...ctx} />;
    case "moments":
      return <Moments {...ctx} />;
    case "dishOfMonth":
      return <DishOfMonth {...ctx} />;
    case "popular":
      return <Popular {...ctx} />;
    case "menuPreview":
      return <MenuPreview {...ctx} />;
    case "tasting":
      return <Tasting {...ctx} />;
    case "reviews":
      return <Reviews {...ctx} />;
    case "events":
      return <Events {...ctx} />;
    case "gallery":
      return <Gallery {...ctx} />;
    case "story":
      return <Story {...ctx} />;
    case "direct":
      return <Direct {...ctx} />;
    case "newsletter":
      return <Newsletter {...ctx} />;
    case "location":
      return <Location {...ctx} />;
  }
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2 font-semibold text-primary">
      <span className="link-underline">{children}</span>
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

function Hero({ t, home, href, lang }: Ctx) {
  const r = home.reviews;
  return (
    <section className="relative isolate flex min-h-[78svh] items-end overflow-hidden bg-carbon text-crema">
      <Image src={DEMO_IMAGES.hero} alt="" fill priority fetchPriority="high" quality={60} sizes="100vw" className="-z-10 object-cover opacity-70" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-carbon via-carbon/50 to-carbon/10" />
      <div className="container-x pt-32 pb-14 lg:pb-20">
        <p className="eyebrow mb-4 !text-crema/80 animate-fade-up">{t.home.eyebrow}</p>
        <h1 className="h-display max-w-4xl text-5xl text-crema sm:text-6xl lg:text-8xl animate-fade-up [animation-delay:80ms]">{t.home.title}</h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-crema/85 sm:text-lg animate-fade-up [animation-delay:160ms]">{t.home.lead}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3 animate-fade-up [animation-delay:240ms]">
          <ActionButtons size="lg" onImage className="flex-wrap" />
          <Link href={href("/menu")} className="btn-on-image btn-lg">
            {t.actions.viewMenu}
          </Link>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <OpenStatus className="rounded-full bg-carbon/60 px-4 py-2 text-sm backdrop-blur" />
          {r.count > 0 && (
            <Link href={href("/resenas")} className="inline-flex items-center gap-2 rounded-full bg-carbon/60 px-4 py-2 text-sm backdrop-blur hover:bg-carbon/80">
              <Stars value={r.average} size="h-3.5 w-3.5" />
              {fill(t.home.ratingBadge, { average: formatRating(r.average, lang), count: String(r.count) })}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Info({ t, site, lang, href }: Ctx) {
  const l = mainLocation(site);
  const today = shiftsOn(l.hours, bogotaDate(), l.specialDays);
  return (
    <section className="border-b border-line bg-surface">
      <div className="container-x grid gap-8 py-10 md:grid-cols-3 md:gap-6">
        <div className="flex gap-4">
          <PinIcon className="mt-1 h-6 w-6 shrink-0 text-primary" />
          <div>
            <h2 className="text-sm font-semibold tracking-wide uppercase">{t.home.info.address}</h2>
            <a href={mapsHref(l)} target="_blank" rel="noopener noreferrer" className="mt-1 block text-[15px] hover:text-primary">
              {l.address}
              {l.neighborhood ? ` · ${l.neighborhood}` : ""}, {l.city}
            </a>
            {site.locations.length > 1 && (
              <Link href={href("/sedes")} className="link-underline mt-2 inline-block text-sm font-semibold text-primary">
                {t.home.info.allLocations}
              </Link>
            )}
          </div>
        </div>
        <div className="flex gap-4">
          <ClockIcon className="mt-1 h-6 w-6 shrink-0 text-primary" />
          <div>
            <h2 className="text-sm font-semibold tracking-wide uppercase">{t.home.info.hours}</h2>
            <p className="mt-1 text-[15px] tabular-nums">{today.length ? formatShifts(today, lang) : t.home.info.closedToday}</p>
            <OpenStatus className="mt-2 text-sm" compact />
          </div>
        </div>
        <div className="flex gap-4">
          <PhoneIcon className="mt-1 h-6 w-6 shrink-0 text-primary" />
          <div>
            <h2 className="text-sm font-semibold tracking-wide uppercase">{t.home.info.contact}</h2>
            <a href={telHref(site.phone)} className="mt-1 block text-[15px] hover:text-primary">
              {site.phone}
            </a>
            <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              <WhatsAppIcon className="h-4 w-4" /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Moments({ t }: Ctx) {
  return (
    <section className="section-y">
      <div className="container-x">
        <SectionHeader eyebrow={t.meta.tagline} title={t.home.momentsTitle} />
        <div className="grid gap-6 md:grid-cols-3">
          {t.home.moments.map((m, i) => {
            const { img, Icon } = MOMENTS[i];
            return (
              <article key={m.name} className="group card overflow-hidden">
                <div className="relative aspect-[4/5] overflow-hidden bg-surface-2">
                  <Image src={img} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-105" />
                  <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-btn bg-bg/90 px-3 py-1.5 text-xs font-semibold text-fg backdrop-blur">
                    <Icon className="h-4 w-4" /> {m.time}
                  </span>
                </div>
                <div className="p-6">
                  <h3 className="h-display text-3xl">{m.name}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{m.text}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function DishOfMonth({ t, home, href, site }: Ctx) {
  const d = home.dishOfMonth;
  if (!d) return null;
  const canOrder = site.modules.delivery || site.modules.pickup;
  return (
    <section className="section-y bg-surface-2/60">
      <div className="container-x grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-surface-2 lg:aspect-[5/4]">
          {d.image && <Image src={d.image} alt={d.name} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />}
        </div>
        <div>
          <p className="eyebrow mb-3">{t.home.dishOfMonth.eyebrow}</p>
          <h2 className="h-display text-4xl sm:text-5xl">{d.name}</h2>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {d.tags.map((tag) => (
              <DishTag key={tag} tag={TAG_KEYS[tag]} label={t.tags[TAG_KEYS[tag]]} />
            ))}
          </div>
          <p className="mt-5 text-lg leading-relaxed">{d.description}</p>
          <p className="mt-3 leading-relaxed text-muted">{t.home.dishOfMonth.text}</p>
          <p className="h-display mt-6 text-3xl tabular-nums">{formatCop(d.price)}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {canOrder && (
              <Link href={href("/pedidos")} className="btn-primary">
                {t.home.dishOfMonth.cta}
              </Link>
            )}
            <Link href={href("/menu")} className="btn-outline">
              {t.actions.viewMenu}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Popular({ t, home, href }: Ctx) {
  if (!home.popular.length) return null;
  return (
    <section className="section-y">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow={t.home.popular.eyebrow} title={t.home.popular.title} className="!mb-0" />
          <MoreLink href={href("/menu")}>{t.home.popular.cta}</MoreLink>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {home.popular.map((d) => (
            <DishCard key={d.slug} dish={d} t={t} href={href(`/plato/${d.slug}`)} />
          ))}
        </div>
      </div>
    </section>
  );
}

function MenuPreview({ t, home, href }: Ctx) {
  if (!home.menuPreview.length) return null;
  return (
    <section className="section-y bg-surface-2/60">
      <div className="container-x">
        <SectionHeader eyebrow={t.home.menuPreview.eyebrow} title={t.home.menuPreview.title} lead={t.home.menuPreview.lead} />
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {home.menuPreview.map((c) => (
            <div key={c.slug}>
              <h3 className="h-display border-b-2 border-fg pb-2 text-2xl">{c.name}</h3>
              <div>
                {c.dishes.map((d) => (
                  <DishCard key={d.slug} dish={d} t={t} href={href(`/plato/${d.slug}`)} compact />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-10">
          <Link href={href("/menu")} className="btn-primary">
            {t.home.popular.cta}
          </Link>
        </div>
      </div>
    </section>
  );
}

function Tasting({ t, home, href, site }: Ctx) {
  const m = home.tasting;
  if (!m) return null;
  return (
    <section className="section-y bg-inverse text-on-inverse">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div>
          <p className="eyebrow mb-3 !text-highlight">{t.home.tasting.eyebrow}</p>
          <h2 className="h-display text-4xl sm:text-5xl">{m.name}</h2>
          <p className="mt-5 text-lg leading-relaxed text-inverse-muted">{m.description}</p>
          <p className="mt-8">
            <span className="h-display text-4xl tabular-nums">{formatCop(m.price)}</span> <span className="text-inverse-muted">{t.home.tasting.perPerson}</span>
          </p>
          {m.pairingPrice != null && <p className="mt-1 text-inverse-muted">{fill(t.home.tasting.pairing, { price: formatCop(m.pairingPrice) })}</p>}
          {site.modules.reservations && (
            <Link href={href("/reservas")} className="btn-primary mt-8">
              <CalendarIcon className="h-4 w-4" /> {t.home.tasting.cta}
            </Link>
          )}
        </div>
        <ol className="space-y-0">
          {m.courses.map((c) => (
            <li key={c.position} className="grid grid-cols-[2.5rem_1fr] gap-3 border-b border-on-inverse/15 py-4 last:border-0">
              <span className="h-display text-2xl text-highlight tabular-nums">{String(c.position).padStart(2, "0")}</span>
              <div>
                <p className="font-semibold">{c.name}</p>
                <p className="mt-0.5 text-sm text-inverse-muted">{c.description}</p>
                {c.pairing && <p className="mt-1 text-xs tracking-wide text-highlight uppercase">{c.pairing}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Reviews({ t, home, href, lang, site }: Ctx) {
  const r = home.reviews;
  if (!r.items.length) return null;
  return (
    <section className="section-y">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeader eyebrow={t.home.reviews.eyebrow} title={t.home.reviews.title} className="!mb-0" />
          <div className="flex items-center gap-4">
            <span className="h-display text-5xl tabular-nums">{formatRating(r.average, lang)}</span>
            <span>
              <Stars value={r.average} label={fill(t.reviews.ratingLabel, { n: formatRating(r.average, lang) })} />
              <span className="block text-sm text-muted">{fill(t.reviews.basedOn, { count: String(r.count) })}</span>
            </span>
          </div>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {r.items.slice(0, 3).map((rv) => (
            <ReviewCard key={rv.id} review={rv} lang={lang} t={t} restaurant={site.name} />
          ))}
        </div>
        <div className="mt-8">
          <MoreLink href={href("/resenas")}>{t.home.reviews.cta}</MoreLink>
        </div>
      </div>
    </section>
  );
}

function Events({ t, home, href, lang, site }: Ctx) {
  if (!site.modules.events || !home.events.length) return null;
  return (
    <section className="section-y bg-surface-2/60">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow={t.home.events.eyebrow} title={t.home.events.title} className="!mb-0" />
          <MoreLink href={href("/eventos")}>{t.home.events.cta}</MoreLink>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3 lg:mt-14">
          {home.events.map((e) => (
            <Link key={e.slug} href={href(`/eventos/${e.slug}`)} className="group card overflow-hidden">
              <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
                {e.image && <Image src={e.image} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
                <span className="absolute top-3 left-3 rounded-btn bg-bg/95 px-3 py-1.5 text-center text-xs font-semibold text-fg">
                  {formatDate(e.startsAt, lang, { weekday: "short", day: "numeric", month: "short" })} · {formatDate(e.startsAt, lang, { hour: "numeric", minute: "2-digit" })}
                </span>
              </div>
              <div className="p-5">
                <h3 className="text-lg font-semibold leading-snug group-hover:text-primary">{e.title}</h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{e.summary}</p>
                <p className="mt-3 text-sm font-semibold">{e.price ? fill(t.home.events.from, { price: formatCop(e.price) }) : t.home.events.free}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Gallery({ t, home, href }: Ctx) {
  if (!home.gallery.length) return null;
  return (
    <section className="section-y">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow={t.home.gallery.eyebrow} title={t.home.gallery.title} className="!mb-0" />
          <MoreLink href={href("/galeria")}>{t.home.gallery.cta}</MoreLink>
        </div>
        <div className="mt-10 lg:mt-14">
          <GalleryGrid images={home.gallery} filters={false} limit={6} />
        </div>
      </div>
    </section>
  );
}

function Story({ t, home, href }: Ctx) {
  return (
    <section className="section-y">
      <div className="container-x grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
        <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-surface-2 lg:order-2">
          <Image src={DEMO_IMAGES.kitchen} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <div>
          <p className="eyebrow mb-3">{t.home.story.eyebrow}</p>
          <h2 className="h-display text-4xl sm:text-5xl">{t.home.story.title}</h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">{t.home.story.text}</p>
          {home.team.length > 0 && (
            <ul className="mt-8 space-y-4">
              {home.team.map((m) => (
                <li key={m.id} className="flex items-center gap-4">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-surface-2">
                    {m.photo && <Image src={m.photo} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <span>
                    <span className="block font-semibold">{m.name}</span>
                    <span className="block text-sm text-muted">{m.role}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8">
            <MoreLink href={href("/nosotros")}>{t.home.story.cta}</MoreLink>
          </div>
        </div>
      </div>
    </section>
  );
}

function Direct({ t, href, site }: Ctx) {
  if (!site.modules.delivery && !site.modules.pickup) return null;
  return (
    <section className="bg-accent text-on-accent">
      <div className="container-x grid items-center gap-8 py-14 md:grid-cols-[auto_1fr_auto] lg:py-16">
        <FlameIcon className="h-12 w-12 opacity-80" strokeWidth={1.2} />
        <div>
          <h2 className="h-display text-3xl sm:text-4xl">{t.home.directTitle}</h2>
          <p className="mt-2 max-w-2xl leading-relaxed">{t.home.directText}</p>
        </div>
        <Link href={href("/pedidos")} className="btn bg-on-accent text-accent hover:opacity-90">
          {t.actions.orderOnline}
        </Link>
      </div>
    </section>
  );
}

function Newsletter({ t }: Ctx) {
  return (
    <section className="border-y border-line bg-surface">
      <div className="container-x grid items-center gap-8 py-14 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="h-display text-3xl sm:text-4xl">{t.newsletter.title}</h2>
          <p className="mt-3 max-w-lg leading-relaxed text-muted">{t.newsletter.text}</p>
        </div>
        <NewsletterForm />
      </div>
    </section>
  );
}

function Location({ t, site, lang }: Ctx) {
  const l = mainLocation(site);
  return (
    <section className="section-y">
      <div className="container-x">
        <SectionHeader eyebrow={t.home.location.eyebrow} title={t.home.location.title} lead={t.home.location.lead} />
        <LocationCard location={l} lang={lang} t={t} fallbackPhone={site.phone} fallbackWhatsapp={site.whatsapp} />
      </div>
    </section>
  );
}
