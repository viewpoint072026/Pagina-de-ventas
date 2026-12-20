import type { Metadata } from "next";
import { LocationCard } from "@/components/content/LocationCard";
import { PageHeader } from "@/components/ui/Section";
import { alternates, resolveLocale } from "@/i18n/server";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return { title: t.locations.title, description: t.locations.lead, alternates: alternates("/sedes", lang) };
}

/** Todas las sedes activas con horario, fechas especiales, cómo llegar, parqueadero y mapa. Se editan en /admin/sedes. */
export default async function LocationsPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  return (
    <>
      <PageHeader title={t.locations.title} lead={t.locations.lead} />
      <div className="container-x section-y space-y-20">
        {site.locations.map((l) => (
          <div key={l.slug} id={l.slug} className="scroll-mt-28">
            <LocationCard location={l} lang={lang} t={t} fallbackPhone={site.phone} fallbackWhatsapp={site.whatsapp} />
          </div>
        ))}
      </div>
    </>
  );
}
