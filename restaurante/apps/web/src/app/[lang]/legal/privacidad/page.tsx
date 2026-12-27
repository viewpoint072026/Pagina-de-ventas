import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";
import { alternates, resolveLocale } from "@/i18n/server";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return { title: t.legal.privacy.title, alternates: alternates("/legal/privacidad", lang) };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  return <LegalPage doc={t.legal.privacy} t={t} site={site} lang={lang} />;
}
