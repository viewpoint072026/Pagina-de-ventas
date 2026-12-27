"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSite } from "@/components/SiteProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import { formatTime } from "@/lib/hours";
import type { ReservationOptions, ReservationView } from "@/lib/reservations";
import { telHref, whatsappHref } from "@/lib/site";
import { partyLabel, TimePicker, WhenPicker, type Selection } from "./pickers";

type Creds = { code: string; token: string };
export const STATUS_TONE: Record<ReservationView["status"], string> = {
  PENDING: "bg-oro/20 text-fg",
  CONFIRMED: "bg-ok/12 text-ok",
  SEATED: "bg-ok/12 text-ok",
  COMPLETED: "bg-surface-2 text-fg",
  CANCELLED: "bg-danger/10 text-danger",
  NO_SHOW: "bg-danger/10 text-danger",
};

/** Ver, cambiar o cancelar una reserva con el código y el token del enlace del correo. */
export function ManageReservation() {
  const { t, lang, href } = useI18n();
  const { site } = useSite();
  const r = t.reservations;
  const [creds, setCreds] = useState<Creds | null | undefined>(undefined);
  const [res, setRes] = useState<ReservationView | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Se lee de la URL en el navegador: la página es estática y el token nunca pasa por el servidor web.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const code = q.get("c");
    const token = q.get("t");
    setCreds(code && token ? { code, token } : null);
  }, []);

  useEffect(() => {
    if (!creds) return;
    api<ReservationView>("/reservations/manage", { method: "POST", json: { ...creds, lang } })
      .then(setRes)
      .catch((e) => setError(errorMessage(e)));
  }, [creds, lang]);

  if (creds === undefined || (creds && !res && !error)) return <div className="skeleton h-72 max-w-2xl" aria-busy="true"><span className="sr-only">{r.loading}</span></div>;
  if (!creds || (!res && error)) {
    return (
      <div className="card max-w-xl p-8">
        <p className="font-semibold">{creds ? error : r.manageMissing}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={href("/reservas")} className="btn-primary">{t.actions.reserveTable}</Link>
          <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-outline">WhatsApp</a>
        </div>
      </div>
    );
  }
  if (!res) return null;

  return (
    <ReservationDetails
      res={res}
      onChange={setRes}
      actions={{
        change: (body) => api<ReservationView>("/reservations/manage", { method: "PATCH", json: { ...creds, lang, ...body } }),
        cancel: () => api<ReservationView>("/reservations/manage/cancel", { method: "POST", json: { ...creds, lang } }),
      }}
    />
  );
}

export type ReservationActions = {
  change: (body: { date: string; time: string | null; partySize: number; area: string | null }) => Promise<ReservationView>;
  cancel: () => Promise<ReservationView>;
};

/** Datos de una reserva con sus acciones. La usan el enlace del correo y «Mis reservas» de la cuenta. */
export function ReservationDetails({ res, onChange, actions }: { res: ReservationView; onChange: (r: ReservationView) => void; actions: ReservationActions }) {
  const { t, lang, href } = useI18n();
  const { site } = useSite();
  const r = t.reservations;
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "change" | "cancel">("view");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<ReservationOptions | null>(null);
  const [sel, setSel] = useState<Selection | null>(null);

  const startChange = async () => {
    setNotice(null);
    setError(null);
    try {
      const o = options ?? (await api<ReservationOptions>(`/reservations/options?lang=${lang}`));
      setOptions(o);
      setSel({ location: res.location.slug, partySize: res.partySize, date: res.date, time: res.time, area: res.area?.slug ?? null });
      setMode("change");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const wa = res.location.whatsapp ?? site.whatsapp;

  return (
    <div className="max-w-3xl space-y-6">
      {notice && <p role="status" className="rounded-btn border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">{notice}</p>}
      {error && <p role="alert" className="rounded-btn border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-5">
          <div>
            <p className="text-[12px] tracking-[0.16em] text-muted uppercase">{r.code}</p>
            <p className="h-display text-2xl tracking-wider">{res.code}</p>
          </div>
          <span className={cx("tag", STATUS_TONE[res.status])}>{r.status[res.status]}</span>
        </div>
        <dl className="grid gap-x-6 gap-y-4 p-6 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">{r.labels.date}</dt><dd className="font-semibold first-letter:uppercase">{res.dateLabel}</dd></div>
          <div><dt className="text-muted">{r.labels.time}</dt><dd className="font-semibold">{formatTime(res.time, lang)}</dd></div>
          <div><dt className="text-muted">{r.labels.party}</dt><dd className="font-semibold">{partyLabel(t, res.partySize)}</dd></div>
          {res.area && <div><dt className="text-muted">{r.labels.area}</dt><dd className="font-semibold">{res.area.name}</dd></div>}
          <div className="sm:col-span-2"><dt className="text-muted">{r.labels.location}</dt><dd className="font-semibold">{res.location.name}</dd><dd className="text-muted">{res.location.address}, {res.location.city}</dd></div>
          {res.occasion && <div><dt className="text-muted">{r.labels.occasion}</dt><dd className="font-semibold">{r.occasions[res.occasion as keyof typeof r.occasions] ?? res.occasion}</dd></div>}
          {res.notes && <div className="sm:col-span-2"><dt className="text-muted">{r.labels.notes}</dt><dd>{res.notes}</dd></div>}
        </dl>
        {mode === "view" && (
          <div className="flex flex-wrap gap-2 border-t border-line px-6 py-5">
            {res.canModify ? (
              <>
                <button className="btn-primary" onClick={startChange}>{r.changeTitle}</button>
                <button className="btn-ghost text-danger" onClick={() => { setNotice(null); setMode("cancel"); }}>{r.cancelTitle.replace(/[¿?]/g, "")}</button>
              </>
            ) : (
              res.status !== "CANCELLED" && <p className="text-sm text-muted">{r.notModifiable}</p>
            )}
            <a className="btn-outline" href={whatsappHref(wa, `${t.whatsapp.message} (${res.code})`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            {res.location.phone && <a className="btn-ghost" href={telHref(res.location.phone)}>{t.actions.call}</a>}
            {res.status === "CANCELLED" && <Link href={href("/reservas")} className="btn-primary">{r.newReservation}</Link>}
          </div>
        )}
      </div>

      {mode === "cancel" && (
        <div className="card border-danger/40 p-6" role="region" aria-label={r.cancelTitle}>
          <h2 className="h-display text-xl">{r.cancelTitle}</h2>
          <p className="mt-1 text-sm text-muted">{r.cancelLead}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              className="btn bg-danger text-white hover:opacity-90"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  onChange(await actions.cancel());
                  setNotice(r.cancelled);
                  setMode("view");
                } catch (e) {
                  setError(errorMessage(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {r.cancelConfirm}
            </button>
            <button className="btn-ghost" onClick={() => setMode("view")}>{r.cancelKeep}</button>
          </div>
        </div>
      )}

      {mode === "change" && options && sel && (
        <div className="card space-y-8 p-6">
          <h2 className="h-display text-xl">{r.changeTitle}</h2>
          <WhenPicker options={{ ...options, locations: options.locations.filter((l) => l.slug === res.location.slug) }} value={sel} onChange={setSel} />
          <TimePicker value={sel} onChange={setSel} onWaitlist={() => window.location.assign(href("/reservas"))} />
          <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
            <button className="btn-ghost" onClick={() => setMode("view")}>{r.back}</button>
            <button
              className="btn-primary"
              disabled={busy || !sel.time}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  onChange(await actions.change({ date: sel.date, time: sel.time, partySize: sel.partySize, area: sel.area }));
                  setMode("view");
                  setNotice(r.changed);
                } catch (e) {
                  setError(errorMessage(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? r.saving : r.saveChange}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
