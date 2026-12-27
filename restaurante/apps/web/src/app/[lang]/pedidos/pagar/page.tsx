import type { Metadata } from "next";
import { MenuUnavailable } from "@/components/menu/MenuUnavailable";
import { Checkout } from "@/components/orders/Checkout";
import { OrdersClosed } from "@/components/orders/OrdersClosed";
import { resolveLocale } from "@/i18n/server";
import { getOrderOptions } from "@/lib/orders-server";
import { getSite } from "@/lib/site-server";

export const revalidate = 60;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.orders.checkoutTitle, robots: { index: false } };
}

export default async function CheckoutPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const [options, site] = await Promise.all([getOrderOptions(), getSite(lang)]);
  return (
    <>
      <div className="border-b border-line bg-surface-2/60"><div className="container-x py-8"><h1 className="h-display text-3xl sm:text-4xl">{t.orders.checkoutTitle}</h1></div></div>
      {!options?.locations.length ? <MenuUnavailable t={t} site={site} /> : options.delivery || options.pickup ? <Checkout options={options} /> : <OrdersClosed lang={lang} t={t} site={site} />}
    </>
  );
}
