import type { Metadata } from "next";
import Link from "next/link";
import { MenuBrowser } from "@/components/menu/MenuBrowser";
import { MenuUnavailable } from "@/components/menu/MenuUnavailable";
import { QrIcon } from "@/components/icons";
import { fill } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { alternates, resolveLocale } from "@/i18n/server";
import { getMenu } from "@/lib/menu-server";
import { mainLocation } from "@/lib/site";
import { getSite } from "@/lib/site-server";

/** Depende de ?sede= y ?mesa=: se arma en cada visita (la carta viene de la caché de un minuto). */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ sede?: string; mesa?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return { title: t.menu.qr.eyebrow, robots: { index: false }, alternates: alternates("/menu/mesa", lang) };
}

/**
 * Menú QR de las mesas (/menu/mesa?sede=chapinero&mesa=12). Abre en el horario actual, muestra solo
 * lo que se vende en esa sede y deja cambiar de horario. Los códigos se imprimen desde /admin/menu/qr.
 */
export default async function TableMenuPage({ params, searchParams }: Props) {
  const { lang, t } = await resolveLocale(params);
  const { sede, mesa } = await searchParams;
  const [menu, site] = await Promise.all([getMenu(lang), getSite(lang)]);
  const location = site.locations.find((l) => l.slug === sede) ?? mainLocation(site);
  const table = mesa && /^[\w-]{1,12}$/.test(mesa) ? mesa : null;

  return (
    <>
      <div className="border-b border-line bg-surface-2/60">
        <div className="container-x flex flex-wrap items-end justify-between gap-4 py-8">
          <div>
            <p className="eyebrow mb-2 inline-flex items-center gap-1.5"><QrIcon className="h-4 w-4" /> {t.menu.qr.eyebrow}</p>
            <h1 className="h-display text-4xl sm:text-5xl">{table ? fill(t.menu.qr.table, { n: table }) : location.name}</h1>
            <p className="mt-2 text-muted">
              {fill(t.menu.qr.lead, { location: location.name })}
              {menu && <> {t.menu.qr.servingNow}: <strong className="text-fg">{t.menu.services[menu.currentService]}</strong>.</>}
            </p>
          </div>
          <Link href={localizePath("/menu", lang)} className="btn-outline btn-sm">{t.menu.qr.seeFull}</Link>
        </div>
      </div>
      {menu && menu.categories.length ? (
        <>
          <MenuBrowser menu={menu} mode="table" initialLocation={location.slug} />
          <p className="container-x pb-16 text-center text-sm text-muted">{t.menu.qr.callWaiter}</p>
        </>
      ) : (
        <MenuUnavailable t={t} site={site} />
      )}
    </>
  );
}
