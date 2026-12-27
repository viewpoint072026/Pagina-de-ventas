import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { LocationCard } from "@/components/content/LocationCard";
import { PageHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { SHARE_IMAGE } from "@/lib/images";
import { restaurantJsonLd } from "@/lib/jsonld";
import { menuPriceRange } from "@/lib/menu-jsonld";
import { getMenu } from "@/lib/menu-server";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/sedes", title: t.locations.title, description: t.locations.lead });
}

/** Todas las sedes activas con horario, fechas especiales, cómo llegar, parqueadero y mapa. Se editan en /admin/sedes. */
export default async function LocationsPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const [site, menu] = await Promise.all([getSite(lang), getMenu(lang)]);
  const priceRange = menuPriceRange(menu);
  return (
    <>
      <JsonLd data={site.locations.map((l) => restaurantJsonLd(site, l, lang, { image: SHARE_IMAGE, priceRange }))} />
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
