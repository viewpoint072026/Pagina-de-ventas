import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/content/ContactForm";
import { MapEmbed } from "@/components/content/MapEmbed";
import { MailIcon, PhoneIcon, PinIcon, WhatsAppIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui/Section";
import { fill } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { mainLocation, mapsHref, telHref, whatsappHref } from "@/lib/site";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ asunto?: string; subject?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/contacto", title: t.contact.title, description: t.contact.lead });
}

/** Contacto: canales directos (WhatsApp, teléfono, correo), formulario (llega a /admin/mensajes) y mapa. */
export default async function ContactPage({ params, searchParams }: Props) {
  const { lang, t } = await resolveLocale(params);
  const sp = await searchParams;
  const site = await getSite(lang);
  const l = mainLocation(site);
  const channels = [
    { Icon: WhatsAppIcon, title: "WhatsApp", value: `+${site.whatsapp.replace(/^57/, "57 ")}`, text: t.contact.whatsappText, href: whatsappHref(site.whatsapp, t.whatsapp.message), external: true },
    { Icon: PhoneIcon, title: t.actions.call, value: site.phone, text: t.contact.phoneText, href: telHref(site.phone) },
    { Icon: MailIcon, title: "Email", value: site.email, text: t.contact.emailText, href: `mailto:${site.email}` },
    { Icon: PinIcon, title: t.footer.visit, value: `${l.address}, ${l.city}`, text: site.locations.length > 1 ? t.home.info.allLocations : t.locations.openMap, href: site.locations.length > 1 ? localizePath("/sedes", lang) : mapsHref(l), external: site.locations.length <= 1 },
  ];
  return (
    <>
      <PageHeader title={t.contact.title} lead={t.contact.lead} />
      <div className="container-x section-y grid gap-14 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
        <div>
          <h2 className="h-display text-2xl">{t.contact.channels}</h2>
          <ul className="mt-6 space-y-3">
            {channels.map((c) => {
              const inner = (
                <>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <c.Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{c.title}</span>
                    <span className="block break-words text-[15px] group-hover:text-primary">{c.value}</span>
                    <span className="block text-sm text-muted">{c.text}</span>
                  </span>
                </>
              );
              return (
                <li key={c.title}>
                  {c.external ? (
                    <a href={c.href} target="_blank" rel="noopener noreferrer" className="group card flex items-start gap-4 p-4 hover:border-fg/30">
                      {inner}
                    </a>
                  ) : c.href.startsWith("/") ? (
                    <Link href={c.href} className="group card flex items-start gap-4 p-4 hover:border-fg/30">
                      {inner}
                    </Link>
                  ) : (
                    <a href={c.href} className="group card flex items-start gap-4 p-4 hover:border-fg/30">
                      {inner}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          <MapEmbed location={l} title={fill(t.locations.map, { name: l.name })} openLabel={t.locations.openMap} className="mt-8 h-72" />
        </div>
        <div>
          <h2 className="h-display text-3xl">{t.contact.formTitle}</h2>
          <p className="mt-2 mb-8 text-muted">{t.contact.formLead}</p>
          <ContactForm initialSubject={sp.asunto ?? sp.subject} />
        </div>
      </div>
    </>
  );
}
