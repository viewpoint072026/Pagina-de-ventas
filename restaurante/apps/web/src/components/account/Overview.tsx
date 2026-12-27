"use client";

import Link from "next/link";
import { BookmarkIcon, CalendarIcon, ChevronRight, PinIcon, UserIcon } from "@/components/icons";
import { partyLabel } from "@/components/reservations/pickers";
import { useSite } from "@/components/SiteProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { formatTime } from "@/lib/hours";
import type { ReservationView } from "@/lib/reservations";
import { Loading, SectionTitle, useAccountData } from "./AccountShell";
import { OrderCard, type MyOrder } from "./OrderCard";

/** Resumen: la próxima reserva, el último pedido (para repetirlo) y accesos a lo demás. */
export function Overview() {
  const { t, lang, href } = useI18n();
  const a = t.account;
  const { site } = useSite();
  const reservations = useAccountData<ReservationView[]>(`/me/reservations?lang=${lang}`);
  const orders = useAccountData<MyOrder[]>(`/me/orders?lang=${lang}`);
  const next = reservations.data?.filter((r) => r.canModify).at(-1);
  const last = orders.data?.[0];
  const links = [
    { key: "addresses", path: "/cuenta/direcciones", Icon: PinIcon },
    { key: "favorites", path: "/cuenta/favoritos", Icon: BookmarkIcon },
    { key: "profile", path: "/cuenta/mis-datos", Icon: UserIcon },
  ] as const;

  return (
    <>
      <SectionTitle>{a.nav.overview}</SectionTitle>
      <div className="space-y-10">
        <section aria-labelledby="proxima">
          <Head id="proxima" title={a.overview.nextReservation} link={href("/cuenta/mis-reservas")} all={reservations.data?.length ? a.seeAll : null} />
          {!reservations.data ? <Loading error={reservations.error} retry={reservations.load} /> : next ? (
            <div className="card flex flex-wrap items-center gap-x-5 gap-y-4 p-5 sm:p-6">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><CalendarIcon className="h-6 w-6" /></span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-semibold"><span className="inline-block first-letter:uppercase">{next.dateLabel}</span> · {formatTime(next.time, lang)}</p>
                <p className="text-sm text-muted">{next.location.name} · {partyLabel(t, next.partySize)}{next.area ? ` · ${next.area.name}` : ""}</p>
              </div>
              <Link href={href("/cuenta/mis-reservas")} className="btn-outline btn-sm">{a.overview.manage}</Link>
            </div>
          ) : (
            <None text={a.overview.noReservation}>{site.modules.reservations && <Link href={href("/reservas")} className="btn-outline btn-sm">{t.actions.reserveTable}</Link>}</None>
          )}
        </section>
        <section aria-labelledby="ultimo">
          <Head id="ultimo" title={a.overview.lastOrder} link={href("/cuenta/mis-pedidos")} all={last ? a.seeAll : null} />
          {!orders.data ? <Loading error={orders.error} retry={orders.load} /> : last ? <OrderCard order={last} /> : (
            <None text={a.overview.noOrder}>{(site.modules.delivery || site.modules.pickup) && <Link href={href("/pedidos")} className="btn-outline btn-sm">{t.actions.orderOnline}</Link>}</None>
          )}
        </section>
        <ul className="grid gap-4 md:grid-cols-3">
          {links.map((l) => (
            <li key={l.key}>
              <Link href={href(l.path)} className="card group flex h-full items-start gap-3 p-5 hover:border-fg/40">
                <l.Icon className="h-5 w-5 shrink-0 text-primary" />
                <span className="flex-1"><span className="block font-semibold">{a.nav[l.key]}</span><span className="mt-1 block text-[13px] leading-relaxed text-muted">{a.overview[l.key]}</span></span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

const Head = ({ id, title, link, all }: { id: string; title: string; link: string; all: string | null }) => (
  <div className="mb-4 flex items-baseline justify-between gap-3">
    <h2 id={id} className="text-lg font-semibold">{title}</h2>
    {all && <Link href={link} className="text-sm font-semibold underline underline-offset-2">{all}</Link>}
  </div>
);

const None = ({ text, children }: { text: string; children?: React.ReactNode }) => <div className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><p className="text-muted">{text}</p>{children}</div>;
