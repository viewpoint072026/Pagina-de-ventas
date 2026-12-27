import type { Metadata } from "next";
import { Overview } from "@/components/account/Overview";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.title };
}

export default function Page() {
  return <Overview />;
}
