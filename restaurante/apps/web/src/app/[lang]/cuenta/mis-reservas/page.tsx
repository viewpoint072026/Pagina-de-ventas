import type { Metadata } from "next";
import { MyReservations } from "@/components/account/MyReservations";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.nav.reservations };
}

export default function Page() {
  return <MyReservations />;
}
