import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactForm } from "@/components/layout/ContactForm";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChatIcon, MailIcon, PinIcon } from "@/components/icons";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contacto", description: "Escríbenos: te respondemos en menos de 24 horas hábiles.", alternates: { canonical: "/contacto" } };

export default function ContactPage() {
  return (
    <div className="container-x pt-8">
      <PageHeader eyebrow="Atención al cliente" title="Contacto" intro="Te respondemos en menos de 24 horas hábiles." crumbs={[{ label: "Inicio", href: "/" }, { label: "Contacto" }]} />
      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_380px]">
        <Suspense>
          <ContactForm />
        </Suspense>
        <aside className="space-y-4">
          {[
            [ChatIcon, "WhatsApp", `+${SITE.whatsapp}`, `https://wa.me/${SITE.whatsapp}`],
            [MailIcon, "Correo", SITE.email, `mailto:${SITE.email}`],
            [PinIcon, "Showroom", SITE.address, undefined],
          ].map(([Icon, t, v, href]) => {
            const I = Icon as typeof MailIcon;
            return (
              <div key={t as string} className="flex gap-4 border border-line bg-white p-5">
                <I className="h-6 w-6 shrink-0" />
                <div className="text-sm">
                  <p className="font-semibold">{t as string}</p>
                  {href ? <a href={href as string} className="text-mute underline underline-offset-4" target={(href as string).startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{v as string}</a> : <p className="text-mute">{v as string}</p>}
                </div>
              </div>
            );
          })}
          <p className="px-1 text-xs text-mute">{SITE.hours}</p>
        </aside>
      </div>
    </div>
  );
}
