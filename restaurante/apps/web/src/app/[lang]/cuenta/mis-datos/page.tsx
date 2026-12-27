import type { Metadata } from "next";
import { Profile } from "@/components/account/Profile";
import { resolveLocale } from "@/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.nav.profile };
}

export default function Page() {
  return <Profile />;
}
