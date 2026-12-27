"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { Empty, Loading, SectionTitle, useAccountData } from "./AccountShell";
import { OrderCard, type MyOrder } from "./OrderCard";

export function MyOrders() {
  const { t, lang, href } = useI18n();
  const a = t.account.orders;
  const { data, error, load } = useAccountData<MyOrder[]>(`/me/orders?lang=${lang}`);
  return (
    <>
      <SectionTitle>{t.account.nav.orders}</SectionTitle>
      {!data ? <Loading error={error} retry={load} /> : data.length ? (
        <div className="space-y-4">{data.map((o) => <OrderCard key={o.number} order={o} />)}</div>
      ) : (
        <Empty title={a.empty} text={a.emptyText}><Link href={href("/pedidos")} className="btn-primary">{t.actions.orderOnline}</Link></Empty>
      )}
    </>
  );
}
