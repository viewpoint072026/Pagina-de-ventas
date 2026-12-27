import type { Metadata } from "next";
import { ReservationWizard } from "@/components/reservations/ReservationWizard";
import { PageHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ sede?: string; location?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/reservas", title: t.reservations.metaTitle, description: t.reservations.metaDescription });
}

/** Reservas en línea: formulario por pasos con disponibilidad real y lista de espera. */
export default async function ReservationsPage({ params, searchParams }: Props) {
  const { t } = await resolveLocale(params);
  const q = await searchParams;
  return (
    <>
      <PageHeader eyebrow={t.reservations.eyebrow} title={t.reservations.title} lead={t.reservations.lead} />
      <div className="container-x py-10 lg:py-16">
        <ReservationWizard initialLocation={q.sede ?? q.location} />
      </div>
    </>
  );
}
