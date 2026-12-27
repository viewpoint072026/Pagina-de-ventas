import type { Metadata } from "next";
import { SignUpForm } from "@/components/account/AuthForms";
import { AuthPage } from "@/components/account/AuthPage";
import { alternates, resolveLocale } from "@/i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return { title: t.account.auth.signUpTitle, robots: { index: false }, alternates: alternates("/registro", lang) };
}

export default async function Page({ params }: Props) {
  const { t } = await resolveLocale(params);
  return <AuthPage title={t.account.auth.signUpTitle} lead={t.account.auth.signUpLead}><SignUpForm /></AuthPage>;
}
