import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarIcon, ClockIcon, PinIcon, TicketIcon, UsersIcon } from "@/components/icons";
import { JsonLd } from "@/components/JsonLd";
import { priceText, seatsBadge } from "@/components/events/EventCard";
import { PromoBand } from "@/components/events/PromoBand";
import { RegistrationForm } from "@/components/events/RegistrationForm";
import { LOCALE_TAGS } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { resolveLocale } from "@/i18n/server";
import { eventDate, eventTime, googleCalendarHref } from "@/lib/events";
import { getEvent } from "@/lib/events-server";
import { breadcrumbJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getSite } from "@/lib/site-server";

export const revalidate = 15;

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await resolveLocale(params);
  const { slug } = await params;
  const e = await getEvent(slug, lang);
  if (!e || e === "missing") return {};
  return pageMetadata(lang, { path: `/eventos/${e.slug}`, title: e.title, description: e.summary, image: e.image ? { url: e.image, alt: e.title } : null });
}

/** Ficha del evento con inscripción y datos estructurados `Event` para Google. */
export default async function EventPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const { slug } = await params;
  const [site, e] = await Promise.all([getSite(lang), getEvent(slug, lang)]);
  if (!site.modules.events || e === "missing") notFound();
  if (!e) throw new Error("La API no respondió");

  const badge = seatsBadge(e, t.events);
  const place = e.location ?? { name: site.name, address: site.locations[0]?.address ?? "", city: site.locations[0]?.city ?? "", slug: "" };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: e.summary,
    startDate: e.startsAt,
    endDate: e.endsAt,
    eventStatus: e.status === "CANCELLED" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: e.image ? [e.image] : undefined,
    inLanguage: LOCALE_TAGS[lang],
    location: { "@type": "Place", name: place.name, address: { "@type": "PostalAddress", streetAddress: place.address, addressLocality: place.city, addressCountry: "CO" } },
    organizer: { "@type": "Restaurant", name: site.name, url: SITE_URL },
    offers: {
      "@type": "Offer",
      price: e.price,
      priceCurrency: "COP",
      availability: e.seatsLeft === 0 ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      url: `${SITE_URL}${localizePath(`/eventos/${e.slug}`, lang)}`,
    },
  };

  const facts = [
    { Icon: CalendarIcon, label: t.events.when, value: eventDate(e.startsAt, lang) },
    { Icon: ClockIcon, label: t.events.time, value: `${eventTime(e.startsAt, lang)} – ${eventTime(e.endsAt, lang)}` },
    { Icon: PinIcon, label: t.events.where, value: [place.name, place.address].filter(Boolean).join(" · ") },
    { Icon: TicketIcon, label: t.events.price, value: priceText(e, t.events) },
    { Icon: UsersIcon, label: t.events.capacity, value: e.capacity == null ? t.events.unlimited : badge?.text ?? "" },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbJsonLd([{ name: t.events.title, path: "/eventos" }, { name: e.title, path: `/eventos/${e.slug}` }], lang)} />
      <section className="relative isolate overflow-hidden bg-carbon text-crema">
        {e.image && <Image src={e.image} alt="" fill priority fetchPriority="high" quality={60} sizes="100vw" className="-z-10 object-cover opacity-55" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-carbon via-carbon/60 to-carbon/20" />
        <div className="container-x pt-28 pb-12 lg:pt-40 lg:pb-16">
          <Link href={localizePath("/eventos", lang)} className="mb-6 inline-flex items-center gap-1.5 text-sm text-crema/80 hover:text-crema">
            <ArrowRight className="h-4 w-4 rotate-180" /> {t.events.back}
          </Link>
          <p className="eyebrow mb-3 !text-crema/80">{eventDate(e.startsAt, lang)} · {eventTime(e.startsAt, lang)}</p>
          <h1 className="h-display max-w-4xl text-4xl text-crema sm:text-5xl lg:text-7xl">{e.title}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-crema/85">{e.summary}</p>
          {badge && <span className={`tag mt-6 ${badge.tone}`}>{badge.text}</span>}
        </div>
      </section>

      <div className="container-x grid gap-12 py-12 lg:grid-cols-[1fr_420px] lg:py-16">
        <div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {facts.map(({ Icon, label, value }, i) => (
              <div key={i} className="relative pl-8">
                <dt className="text-[12px] font-semibold tracking-[0.12em] text-muted uppercase">{label}</dt>
                <dd className="first-letter:uppercase">
                  <Icon className="absolute top-0.5 left-0 h-5 w-5 text-primary" />
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 max-w-2xl space-y-4 text-lg leading-relaxed">
            {e.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          </div>
          {e.status === "PUBLISHED" && (
            <a href={googleCalendarHref(e, site.name)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm mt-8">
              <CalendarIcon className="h-4 w-4" /> {t.events.addToCalendar}
            </a>
          )}
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start" id="inscripcion">
          <RegistrationForm event={e} />
        </aside>
      </div>

      <div className="container-x pb-16 lg:pb-24">
        <PromoBand lang={lang} t={t.events} show={{ private: true, gift: site.modules.giftCards }} />
      </div>
    </>
  );
}
