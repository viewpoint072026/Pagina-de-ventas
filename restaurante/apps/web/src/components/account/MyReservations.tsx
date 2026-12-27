"use client";

import Link from "next/link";
import { ReservationDetails, STATUS_TONE } from "@/components/reservations/ManageReservation";
import { partyLabel } from "@/components/reservations/pickers";
import { useI18n } from "@/i18n/I18nProvider";
import { api } from "@/lib/api";
import { cx } from "@/lib/format";
import { formatTime } from "@/lib/hours";
import type { ReservationView } from "@/lib/reservations";
import { Empty, Loading, SectionTitle, useAccountData } from "./AccountShell";

export function MyReservations() {
  const { t, lang, href } = useI18n();
  const a = t.account.reservations;
  const { data, set, error, load } = useAccountData<ReservationView[]>(`/me/reservations?lang=${lang}`);
  const title = <SectionTitle action={<Link href={href("/reservas")} className="btn-primary btn-sm">{t.actions.reserveTable}</Link>}>{t.account.nav.reservations}</SectionTitle>;
  if (!data) return <>{title}<Loading error={error} retry={load} /></>;
  if (!data.length) return <>{title}<Empty title={a.empty} text={a.emptyText} /></>;

  const now = Date.now();
  // La API las entrega de la más lejana a la más antigua: la próxima va primero. Una recién cancelada se queda a la vista.
  const upcoming = data.filter((r) => new Date(r.startsAt).getTime() > now).reverse();
  const past = data.filter((r) => new Date(r.startsAt).getTime() <= now);
  const replace = (next: ReservationView) => set(data.map((r) => (r.code === next.code ? next : r)));

  return (
    <>
      {title}
      {upcoming.length > 0 && (
        <section aria-labelledby="proximas">
          <h2 id="proximas" className="mb-4 text-lg font-semibold">{a.upcoming}</h2>
          <div className="space-y-6">
            {upcoming.map((r) => (
              <ReservationDetails
                key={r.code}
                res={r}
                onChange={replace}
                actions={{
                  change: (body) => api<ReservationView>(`/me/reservations/${r.code}`, { method: "PATCH", json: { ...body, lang } }),
                  cancel: () => api<ReservationView>(`/me/reservations/${r.code}/cancel?lang=${lang}`, { method: "POST" }),
                }}
              />
            ))}
          </div>
        </section>
      )}
      {past.length > 0 && (
        <section aria-labelledby="anteriores" className="mt-10">
          <h2 id="anteriores" className="mb-2 text-lg font-semibold">{a.past}</h2>
          <ul className="divide-y divide-line">
            {past.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4 text-sm">
                <div>
                  <p className="font-semibold"><span className="inline-block first-letter:uppercase">{r.dateLabel}</span> · {formatTime(r.time, lang)}</p>
                  <p className="text-muted">{r.location.name} · {partyLabel(t, r.partySize)} · {r.code}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cx("tag", STATUS_TONE[r.status])}>{t.reservations.status[r.status]}</span>
                  <Link href={`${href("/reservas")}?sede=${r.location.slug}`} className="font-semibold underline underline-offset-2">{a.again}</Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
