import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";
import { fill } from "@/i18n/dictionaries";
import { resolveLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return pageMetadata(lang, { path: "/legal/privacidad", title: t.legal.privacy.title, description: fill(t.legal.privacy.lead, { name: (await getSite(lang)).name }) });
}

export default async function Page({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  return <LegalPage doc={t.legal.privacy} t={t} site={site} lang={lang} />;
}
