import type { Metadata } from "next";
import { Suspense } from "react";
import { RegistrationStatus } from "@/components/events/RegistrationStatus";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.events.registration.eyebrow, robots: { index: false, follow: false } };
}

/** Página privada de la inscripción (enlace con token): estado del pago y cancelación. */
export default async function RegistrationPage({ params }: { params: Promise<{ lang: string }> }) {
  await resolveLocale(params);
  return (
    <Suspense>
      <RegistrationStatus />
    </Suspense>
  );
}
