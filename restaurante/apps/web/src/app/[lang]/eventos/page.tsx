import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarIcon } from "@/components/icons";
import { EventsBrowser } from "@/components/events/EventsBrowser";
import { PromoBand } from "@/components/events/PromoBand";
import { PageHeader } from "@/components/ui/Section";
import { localizePath } from "@/i18n/routes";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getEvents } from "@/lib/events-server";
import { getSite } from "@/lib/site-server";

export const revalidate = 30;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/eventos", title: t.events.title, description: t.events.metaDescription });
}

/** Agenda de eventos: filtro por mes, evento destacado y llamados a eventos privados y tarjetas de regalo. */
export default async function EventsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await resolveLocale(params);
  const [site, events] = await Promise.all([getSite(lang), getEvents(lang)]);
  if (!site.modules.events || events === null) notFound();

  return (
    <>
      <PageHeader eyebrow={t.events.eyebrow} title={t.events.title} lead={t.events.lead} />
      <div className="container-x section-y">
        {events.length ? (
          <EventsBrowser events={events} />
        ) : (
          <div className="card mx-auto max-w-xl p-10 text-center">
            <CalendarIcon className="mx-auto h-10 w-10 text-muted" strokeWidth={1.2} />
            <h2 className="h-display mt-4 text-2xl">{t.events.empty}</h2>
            <p className="mt-2 text-muted">{t.events.emptyText}</p>
            <Link href={localizePath("/eventos-privados", lang)} className="btn-primary mt-6">{t.events.privateCta}</Link>
          </div>
        )}
      </div>
      <div className="container-x pb-16 lg:pb-24">
        <PromoBand lang={lang} t={t.events} show={{ private: true, gift: site.modules.giftCards }} />
      </div>
    </>
  );
}
