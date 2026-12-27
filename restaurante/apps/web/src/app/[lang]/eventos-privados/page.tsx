import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChatIcon, LeafIcon, StoreIcon, WhatsAppIcon } from "@/components/icons";
import { PrivateEventForm } from "@/components/events/PrivateEventForm";
import { PageHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { DEMO_IMAGES } from "@/lib/images";
import { whatsappHref } from "@/lib/site";
import { getSite } from "@/lib/site-server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/eventos-privados", title: t.privateEvents.eyebrow, description: t.privateEvents.metaDescription });
}

const PERK_ICONS = [LeafIcon, StoreIcon, ChatIcon];

/** Eventos privados: qué ofrecemos y formulario de cotización. */
export default async function PrivateEventsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  if (!site.modules.events) notFound();
  const p = t.privateEvents;

  return (
    <>
      <PageHeader eyebrow={p.eyebrow} title={p.title} lead={p.lead} />
      <div className="container-x grid gap-12 py-12 lg:grid-cols-[1fr_1.15fr] lg:py-20">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-surface-2">
            <Image src={DEMO_IMAGES.dinner} alt="" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
          <ul className="mt-10 space-y-7">
            {p.perks.map((perk, i) => {
              const Icon = PERK_ICONS[i];
              return (
                <li key={perk.title} className="flex gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                  <div>
                    <h2 className="text-lg font-semibold">{perk.title}</h2>
                    <p className="mt-1 leading-relaxed text-muted">{perk.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-outline mt-10">
            <WhatsAppIcon className="h-4 w-4" /> WhatsApp
          </a>
        </div>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <PrivateEventForm />
        </div>
      </div>
    </>
  );
}
