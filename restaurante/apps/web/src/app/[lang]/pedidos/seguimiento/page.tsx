import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderTracking } from "@/components/orders/OrderTracking";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  // El enlace lleva un token: no se indexa ni se envía como referencia a otros sitios.
  return { title: t.orders.tracking.metaTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Página privada del pedido (enlace con token): estado, pago pendiente y cancelación. */
export default async function TrackingPage({ params }: { params: Promise<{ lang: string }> }) {
  await resolveLocale(params);
  return (
    <Suspense>
      <OrderTracking />
    </Suspense>
  );
}
