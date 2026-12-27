import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BalanceCheck } from "@/components/gift-cards/BalanceCheck";
import { GiftCardForm } from "@/components/gift-cards/GiftCardForm";
import { PageHeader } from "@/components/ui/Section";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getGiftCardOptions } from "@/lib/events-server";
import { getSite } from "@/lib/site-server";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/tarjetas-regalo", title: t.giftCards.eyebrow, description: t.giftCards.metaDescription });
}

/** Compra de tarjetas de regalo y consulta de saldo. */
export default async function GiftCardsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await resolveLocale(params);
  const [site, options] = await Promise.all([getSite(lang), getGiftCardOptions()]);
  if (!site.modules.giftCards || options === "missing") notFound();
  const g = t.giftCards;
  // Sin API se muestra la tarjeta con la opción de WhatsApp.
  const opts = options ?? { amounts: [50_000, 100_000, 150_000, 200_000, 300_000], min: 30_000, max: 2_000_000, validDays: 365, paymentMethods: [] };

  return (
    <>
      <PageHeader eyebrow={g.eyebrow} title={g.title} lead={g.lead} />
      <div className="container-x py-12 lg:py-16">
        <ol className="mb-12 grid gap-6 sm:grid-cols-3">
          {g.steps.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span className="h-display grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-lg">{i + 1}</span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-muted">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <GiftCardForm options={opts} />
        <div className="mt-14 max-w-2xl">
          <BalanceCheck />
        </div>
      </div>
    </>
  );
}
