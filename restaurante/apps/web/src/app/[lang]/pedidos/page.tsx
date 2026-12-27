import type { Metadata } from "next";
import { MenuUnavailable } from "@/components/menu/MenuUnavailable";
import { OrderBuilder } from "@/components/orders/OrderBuilder";
import { OrdersClosed } from "@/components/orders/OrdersClosed";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getMenu } from "@/lib/menu-server";
import { getOrderOptions } from "@/lib/orders-server";
import { getSite } from "@/lib/site-server";

export const revalidate = 60;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/pedidos", title: t.orders.metaTitle, description: t.orders.metaDescription });
}

/** Pedidos a domicilio y para recoger: la carta con carrito. */
export default async function OrderPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const [menu, options, site] = await Promise.all([getMenu(lang), getOrderOptions(), getSite(lang)]);
  return (
    <>
      <div className="border-b border-line bg-surface-2/60">
        <div className="container-x py-8 lg:py-12">
          <h1 className="h-display text-4xl sm:text-5xl">{t.orders.title}</h1>
          <p className="mt-3 max-w-2xl text-muted sm:text-lg">{t.orders.lead}</p>
        </div>
      </div>
      {!menu?.categories.length || !options?.locations.length ? <MenuUnavailable t={t} site={site} /> : options.delivery || options.pickup ? <OrderBuilder menu={menu} options={options} /> : <OrdersClosed lang={lang} t={t} site={site} />}
    </>
  );
}
