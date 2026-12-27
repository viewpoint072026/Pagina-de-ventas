import type { Metadata } from "next";
import { ResetForm } from "@/components/account/AuthForms";
import { AuthPage } from "@/components/account/AuthPage";
import { alternates, resolveLocale } from "@/i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  // El enlace lleva un token: no se envía como referencia a otros sitios.
  return { title: t.account.auth.resetTitle, robots: { index: false }, alternates: alternates("/restablecer", lang), referrer: "no-referrer" };
}

export default async function Page({ params }: Props) {
  const { t } = await resolveLocale(params);
  return <AuthPage title={t.account.auth.resetTitle}><ResetForm /></AuthPage>;
}
