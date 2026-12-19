import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/Section";
import { LOCALES } from "@/i18n/config";
import { localizePath } from "@/i18n/routes";
import { alternates, resolveLocale } from "@/i18n/server";
import { telHref, UPCOMING_SECTIONS, whatsappHref } from "@/lib/site";
import { getSite } from "@/lib/site-server";

/**
 * Secciones que llegan en las próximas tareas: muestran «Próximamente» en lugar de un 404 para
 * que los enlaces del menú funcionen desde ya. Cada tarea crea su propia carpeta (app/[lang]/menu…),
 * que tiene prioridad sobre esta ruta; entonces conviene quitar la sección de UPCOMING_SECTIONS.
 * Cualquier otra ruta responde 404 con la página de error del sitio (not-found.tsx).
 */
export function generateStaticParams() {
  return LOCALES.flatMap((lang) => UPCOMING_SECTIONS.map((s) => ({ lang, slug: s.path.split("/").filter(Boolean) })));
}

type Props = { params: Promise<{ lang: string; slug: string[] }> };

const find = (slug: string[]) => UPCOMING_SECTIONS.find((s) => s.path === `/${slug.join("/")}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const section = find((await params).slug);
  if (!section) return {};
  return { title: t.nav[section.navKey], robots: { index: false }, alternates: alternates(section.path, lang) };
}

export default async function UpcomingSection({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const section = find((await params).slug);
  if (!section) notFound();
  const site = await getSite(lang);

  return (
    <>
      <PageHeader eyebrow={t.comingSoon.eyebrow} title={t.nav[section.navKey]} lead={t.comingSoon.text} />
      <div className="container-x flex flex-wrap gap-3 py-12">
        <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-primary">
          WhatsApp
        </a>
        <a href={telHref(site.phone)} className="btn-outline">
          {t.actions.call} · {site.phone}
        </a>
        <Link href={localizePath("/", lang)} className="btn-ghost">
          {t.actions.backHome}
        </Link>
      </div>
    </>
  );
}
