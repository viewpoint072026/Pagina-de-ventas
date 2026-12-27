"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WhatsAppIcon } from "@/components/icons";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { MAX_SEATS, runPaymentAction, type PaymentAction, type PaymentOption, type SiteEvent } from "@/lib/events";
import { formatCop } from "@/lib/format";
import { whatsappHref } from "@/lib/site";
import { ConsentCheck, FormError, FormField, PaymentPicker } from "./ui";

type Result = { code: string; token: string; status: string; action: PaymentAction };

/** Inscripción a un evento: datos, cupos, medio de pago y envío a la pasarela si aplica. */
export function RegistrationForm({ event: e }: { event: SiteEvent }) {
  const { lang, t, href } = useI18n();
  const { site } = useSite();
  const router = useRouter();
  const f = t.events.form;
  const maxSeats = Math.min(MAX_SEATS, e.seatsLeft ?? MAX_SEATS);
  const [form, setForm] = useState({ name: "", email: "", phone: "", seats: 1 });
  const [accept, setAccept] = useState(false);
  const [method, setMethod] = useState<PaymentOption["method"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const total = e.price * form.seats;
  const options = (e.paymentMethods ?? []).map((o) => ({ ...o, available: !(o.maxTotal && total > o.maxTotal) }));
  const chosen = options.find((o) => o.method === method && o.available) ?? null;
  const wa = whatsappHref(site.whatsapp, fill(f.whatsappMessage, { event: e.title }));

  if (!e.open) {
    const text = e.status === "CANCELLED" ? f.cancelledText : e.seatsLeft === 0 ? f.soldOutText : f.closed;
    return (
      <div className="card p-6">
        <p className="leading-relaxed">{text}</p>
        {e.status !== "CANCELLED" && e.seatsLeft === 0 && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline mt-5 w-full"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
        )}
      </div>
    );
  }
  if (e.price > 0 && options.length === 0) {
    return (
      <div className="card p-6">
        <h2 className="h-display text-2xl">{f.title}</h2>
        <p className="mt-3 leading-relaxed text-muted">{f.noMethods}</p>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5 w-full"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
      </div>
    );
  }

  const submitLabel = busy ? f.submitting : e.price === 0 ? f.submitFree : chosen?.method === "COD" ? f.submitVenue : fill(f.submitPay, { total: formatCop(total) });

  return (
    <form
      className="card space-y-5 p-6"
      noValidate={false}
      onSubmit={async (ev) => {
        ev.preventDefault();
        setError(null);
        if (e.price > 0 && !chosen) return setError(f.method);
        setBusy(true);
        try {
          const r = await api<Result>(`/events/${e.slug}/registrations`, {
            method: "POST",
            json: { ...form, method: e.price > 0 ? chosen!.method : undefined, locale: lang, acceptTerms: accept },
          });
          if (r.action.type !== "none") {
            setRedirecting(true);
            runPaymentAction(r.action);
            return;
          }
          router.push(`${href("/eventos/inscripcion")}?codigo=${encodeURIComponent(r.code)}&token=${encodeURIComponent(r.token)}`);
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="h-display text-2xl">{f.title}</h2>
        <p className="text-sm font-semibold">{e.price === 0 ? t.events.free : `${formatCop(e.price)} ${t.events.perPerson}`}</p>
      </div>
      <FormField label={f.name}>{(id) => <input id={id} required minLength={2} maxLength={80} autoComplete="name" className="field" value={form.name} onChange={(x) => setForm({ ...form, name: x.target.value })} />}</FormField>
      <FormField label={f.email}>{(id) => <input id={id} type="email" required autoComplete="email" className="field" value={form.email} onChange={(x) => setForm({ ...form, email: x.target.value })} />}</FormField>
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <FormField label={f.phone}>{(id) => <input id={id} type="tel" required inputMode="tel" autoComplete="tel" placeholder="300 123 4567" className="field" value={form.phone} onChange={(x) => setForm({ ...form, phone: x.target.value })} />}</FormField>
        <FormField label={f.seats}>
          {(id) => (
            <select id={id} className="field" value={form.seats} onChange={(x) => setForm({ ...form, seats: Number(x.target.value) })}>
              {Array.from({ length: maxSeats }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}
        </FormField>
      </div>
      {e.price > 0 && (
        <>
          <PaymentPicker options={options} value={chosen?.method ?? null} onChange={setMethod} legend={f.method} />
          <div className="flex items-center justify-between border-t border-line pt-4">
            <span className="text-sm text-muted">{f.total}</span>
            <span className="h-display text-2xl">{formatCop(total)}</span>
          </div>
          {chosen && <p className="text-[13px] text-muted">{chosen.method === "COD" ? f.venueNote : `${f.hold} ${t.payments.secure}`}</p>}
        </>
      )}
      <ConsentCheck checked={accept} onChange={setAccept} before={f.accept} linkText={f.policy} href={href("/legal/privacidad")} />
      <FormError message={error} />
      <button type="submit" disabled={busy} className="btn-primary w-full">{redirecting ? t.payments.redirecting : submitLabel}</button>
    </form>
  );
}
