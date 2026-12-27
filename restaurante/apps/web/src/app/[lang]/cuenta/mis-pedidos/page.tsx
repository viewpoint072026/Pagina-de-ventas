import type { Metadata } from "next";
import { MyOrders } from "@/components/account/MyOrders";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.nav.orders };
}

export default function Page() {
  return <MyOrders />;
}
