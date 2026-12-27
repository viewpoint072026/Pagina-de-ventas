import type { Metadata } from "next";
import { Addresses } from "@/components/account/Addresses";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.nav.addresses };
}

export default function Page() {
  return <Addresses />;
}
