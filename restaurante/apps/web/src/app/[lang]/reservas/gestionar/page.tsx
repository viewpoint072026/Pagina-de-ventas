import type { Metadata } from "next";
import { ManageReservation } from "@/components/reservations/ManageReservation";
import { PageHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  // Página personal (llega con el token del correo): no se indexa.
  return { title: t.reservations.manageTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Cambiar o cancelar la reserva desde el enlace del correo (?c=código&t=token). */
export default async function ManageReservationPage({ params }: Props) {
  const { t } = await resolveLocale(params);
  return (
    <>
      <PageHeader eyebrow={t.reservations.eyebrow} title={t.reservations.manageTitle} lead={t.reservations.manageLead} />
      <div className="container-x py-10 lg:py-16">
        <ManageReservation />
      </div>
    </>
  );
}
