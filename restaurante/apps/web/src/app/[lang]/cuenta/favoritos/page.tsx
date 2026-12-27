import type { Metadata } from "next";
import { MyFavorites } from "@/components/account/MyFavorites";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.nav.favorites };
}

export default function Page() {
  return <MyFavorites />;
}
