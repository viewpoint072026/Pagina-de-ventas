"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CalendarIcon, CheckIcon, ClockIcon, CloseIcon, PinIcon, WhatsAppIcon } from "@/components/icons";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, ApiError, errorMessage } from "@/lib/api";
import { eventDate, eventTime, googleCalendarHref, type Registration } from "@/lib/events";
import { cx, formatCop } from "@/lib/format";
import { whatsappHref } from "@/lib/site";
import { FormError } from "./ui";

/**
 * Estado de una inscripción: al volver de la pasarela o desde el enlace del correo.
 * Mientras el pago está pendiente consulta cada 4 segundos (máximo 2 minutos).
 */
export function RegistrationStatus() {
  const { lang, t, href } = useI18n();
  const { site } = useSite();
  const params = useSearchParams();
  const code = params.get("codigo") ?? "";
  const token = params.get("token") ?? "";
  // Wompi añade ?id=… y Mercado Pago ?payment_id=… al volver.
  const tx = params.get("id") ?? params.get("payment_id") ?? "";
  const r = t.events.registration;
  const [reg, setReg] = useState<Registration | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!code || !token) return setMissing(true);
    try {
      const q = new URLSearchParams({ token, lang, ...(tx ? { tx } : {}) });
      setReg(await api<Registration>(`/event-registrations/${encodeURIComponent(code)}?${q}`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setError(errorMessage(e));
    }
  }, [code, token, tx, lang]);

  useEffect(() => {
    void load();
  }, [load]);
  const pending = reg?.status === "PENDING_PAYMENT" && !reg.holdExpired;
  useEffect(() => {
    if (!pending) return;
    let n = 0;
    const id = setInterval(() => {
      if (++n > 30) return clearInterval(id);
      void load();
    }, 4000);
    return () => clearInterval(id);
  }, [pending, load]);

  if (missing) return <Box><p>{r.notFound}</p></Box>;
  if (!reg) return <Box>{error ? <FormError message={error} /> : <p aria-busy="true" className="text-muted">{r.loading}</p>}</Box>;

  const e = reg.event;
  const state =
    reg.status === "CONFIRMED"
      ? { tone: "ok", Icon: CheckIcon, title: r.confirmed, text: fill(r.confirmedText, { email: reg.email }) }
      : reg.status === "CANCELLED"
        ? { tone: "muted", Icon: CloseIcon, title: r.cancelled, text: e.status === "CANCELLED" ? r.eventCancelled : r.cancelledText }
        : reg.holdExpired
          ? { tone: "danger", Icon: CloseIcon, title: r.expired, text: r.expiredText }
          : { tone: "warn", Icon: ClockIcon, title: r.pending, text: r.pendingText };

  return (
    <Box>
      <div role="status" aria-live="polite" className="flex items-start gap-4">
        <span className={cx("grid h-12 w-12 shrink-0 place-items-center rounded-full", state.tone === "ok" ? "bg-ok/12 text-ok" : state.tone === "danger" ? "bg-danger/10 text-danger" : state.tone === "warn" ? "bg-oro/20 text-fg" : "bg-surface-2 text-muted")}>
          <state.Icon className={cx("h-6 w-6", state.tone === "warn" && "animate-pulse")} />
        </span>
        <div>
          <h1 className="h-display text-3xl">{state.title}</h1>
          <p className="mt-2 leading-relaxed text-muted">{state.text}</p>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-card border border-line">
        <div className="flex gap-4 bg-surface-2/60 p-5">
          {e.image && (
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-btn">
              <Image src={e.image} alt="" fill sizes="80px" className="object-cover" />
            </div>
          )}
          <div className="min-w-0">
            <Link href={href(`/eventos/${e.slug}`)} className="h-display text-xl hover:underline">{e.title}</Link>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted first-letter:uppercase"><CalendarIcon className="h-4 w-4" /> {eventDate(e.startsAt, lang)} · {eventTime(e.startsAt, lang)}</p>
            {e.location && <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted"><PinIcon className="h-4 w-4" /> {e.location.name}</p>}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-px bg-line text-sm sm:grid-cols-4">
          {[
            [r.code, reg.code],
            [t.events.form.seats, String(reg.seats)],
            [t.events.form.total, reg.total ? formatCop(reg.total) : t.events.free],
            [r.payment, reg.total === 0 ? "—" : reg.paid ? r.paid : reg.paymentMethod === "COD" ? r.payAtVenue : t.payments[reg.paymentMethod ?? "WOMPI"].label],
          ].map(([k, v]) => (
            <div key={k} className="bg-surface p-4">
              <dt className="text-[12px] text-muted">{k}</dt>
              <dd className={cx("mt-0.5 font-semibold", k === r.code && "font-mono tracking-wider")}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        {reg.status === "CONFIRMED" && (
          <a href={googleCalendarHref({ ...e, summary: e.title }, site.name)} target="_blank" rel="noopener noreferrer" className="btn-primary">
            <CalendarIcon className="h-4 w-4" /> {t.events.addToCalendar}
          </a>
        )}
        {(reg.status === "CANCELLED" || reg.holdExpired) && e.status !== "CANCELLED" && <Link href={href(`/eventos/${e.slug}`)} className="btn-primary">{r.retry}</Link>}
        <Link href={href("/eventos")} className="btn-ghost">{t.events.back}</Link>
      </div>

      {reg.status !== "CANCELLED" && !reg.holdExpired && (
        <div className="mt-8 border-t border-line pt-6">
          {reg.canCancel ? (
            asking ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm">{r.cancelQuestion}</p>
                <button
                  type="button"
                  disabled={busy}
                  className="btn btn-sm bg-danger text-white hover:opacity-90"
                  onClick={async () => {
                    setBusy(true);
                    try {
                      setReg(await api<Registration>(`/event-registrations/${encodeURIComponent(code)}/cancel?${new URLSearchParams({ token, lang })}`, { method: "POST" }));
                      setAsking(false);
                    } catch (err) {
                      setError(errorMessage(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {r.confirmCancel}
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setAsking(false)}>{r.keep}</button>
              </div>
            ) : (
              <button type="button" className="text-sm font-semibold text-danger underline underline-offset-2" onClick={() => setAsking(true)}>{r.cancel}</button>
            )
          ) : (
            reg.paid && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                {r.cancelPaid}
                <a href={whatsappHref(site.whatsapp, `${reg.code} · ${e.title}`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg underline"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
              </p>
            )
          )}
          <div className="mt-3"><FormError message={error} /></div>
        </div>
      )}
    </Box>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return <div className="container-x py-14 lg:py-20"><div className="card mx-auto max-w-2xl p-6 sm:p-10">{children}</div></div>;
}
