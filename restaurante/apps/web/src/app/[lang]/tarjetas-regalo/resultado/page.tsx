import type { Metadata } from "next";
import { Suspense } from "react";
import { PurchaseResult } from "@/components/gift-cards/PurchaseResult";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.giftCards.eyebrow, robots: { index: false, follow: false } };
}

/** Página privada de la compra (enlace con token): estado del pago y la tarjeta. */
export default async function GiftCardResultPage({ params }: { params: Promise<{ lang: string }> }) {
  await resolveLocale(params);
  return (
    <Suspense>
      <PurchaseResult />
    </Suspense>
  );
}
