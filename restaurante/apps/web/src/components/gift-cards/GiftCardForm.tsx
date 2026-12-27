"use client";

import { useState } from "react";
import { WhatsAppIcon } from "@/components/icons";
import { ConsentCheck, FormError, FormField, PaymentPicker } from "@/components/events/ui";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { runPaymentAction, type PaymentAction, type PaymentOption } from "@/lib/events";
import type { GiftCardOptions } from "@/lib/events-server";
import { cx, formatCop } from "@/lib/format";
import { whatsappHref } from "@/lib/site";
import { GiftCardVisual } from "./GiftCardVisual";

const bogotaYmd = (addDays = 0) => new Date(Date.now() - 5 * 3_600_000 + addDays * 86_400_000).toISOString().slice(0, 10);

/** Compra de tarjeta de regalo con vista previa en vivo. */
export function GiftCardForm({ options }: { options: GiftCardOptions }) {
  const { lang, t, href } = useI18n();
  const { site } = useSite();
  const g = t.giftCards;
  const [amount, setAmount] = useState(options.amounts[1] ?? options.amounts[0]);
  const [custom, setCustom] = useState("");
  const [form, setForm] = useState({ purchaserName: "", purchaserEmail: "", recipientName: "", recipientEmail: "", message: "", sendDate: "" });
  const [method, setMethod] = useState<PaymentOption["method"] | null>(options.paymentMethods.length === 1 ? options.paymentMethods[0].method : null);
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const value = custom ? Number(custom.replace(/\D/g, "")) || 0 : amount;
  const customError = custom && (value < options.min || value > options.max) ? fill(g.customHint, { min: formatCop(options.min), max: formatCop(options.max) }) : undefined;

  if (!options.paymentMethods.length) {
    return (
      <div className="card max-w-xl p-6 sm:p-8">
        <GiftCardVisual restaurant={site.name} label={g.cardLabel} amount={amount} />
        <p className="mt-6 leading-relaxed text-muted">{g.unavailable}</p>
        <a href={whatsappHref(site.whatsapp, g.whatsappMessage)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_420px]">
      <form
        className="card order-2 space-y-6 p-6 sm:p-8 lg:order-1"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          if (customError) return setError(customError);
          if (!method) return setError(g.method);
          setBusy(true);
          try {
            const r = await api<{ id: string; token: string; action: PaymentAction }>("/gift-cards", {
              method: "POST",
              json: { ...form, amount: value, method, locale: lang, acceptTerms: accept },
            });
            if (!runPaymentAction(r.action)) setBusy(false);
          } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
          }
        }}
      >
        <fieldset>
          <legend className="label">{g.amount}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {options.amounts.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={!custom && amount === a}
                onClick={() => {
                  setAmount(a);
                  setCustom("");
                }}
                className={cx("btn btn-sm border px-2", !custom && amount === a ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-fg/40")}
              >
                {formatCop(a).replace(/\.000$/, " mil").replace("$ ", "$")}
              </button>
            ))}
            <input
              aria-label={g.custom}
              inputMode="numeric"
              placeholder={g.custom}
              value={custom ? formatCop(value) : ""}
              onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))}
              className={cx("field h-10 px-3 text-[13px]", custom && "border-primary")}
            />
          </div>
          {customError && <p className="error-text">{customError}</p>}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={g.recipientName}>{(id) => <input id={id} required minLength={2} maxLength={80} className="field" value={form.recipientName} onChange={set("recipientName")} />}</FormField>
          <FormField label={g.recipientEmail} hint={g.recipientEmailHint}>{(id, d) => <input id={id} aria-describedby={d} type="email" className="field" value={form.recipientEmail} onChange={set("recipientEmail")} />}</FormField>
        </div>
        <FormField label={g.message}>{(id) => <textarea id={id} maxLength={300} placeholder={g.messagePlaceholder} className="field-area min-h-20" value={form.message} onChange={set("message")} />}</FormField>
        {form.recipientEmail && (
          <FormField label={g.sendDate} hint={g.sendDateHint}>{(id, d) => <input id={id} aria-describedby={d} type="date" min={bogotaYmd()} max={bogotaYmd(90)} className="field sm:max-w-xs" value={form.sendDate} onChange={set("sendDate")} />}</FormField>
        )}
        <div className="grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
          <FormField label={g.purchaserName}>{(id) => <input id={id} required minLength={2} maxLength={80} autoComplete="name" className="field" value={form.purchaserName} onChange={set("purchaserName")} />}</FormField>
          <FormField label={g.purchaserEmail}>{(id) => <input id={id} type="email" required autoComplete="email" className="field" value={form.purchaserEmail} onChange={set("purchaserEmail")} />}</FormField>
        </div>
        <PaymentPicker options={options.paymentMethods} value={method} onChange={setMethod} legend={g.method} />
        <ConsentCheck checked={accept} onChange={setAccept} before={g.accept} linkText={g.terms} href="#condiciones" />
        <FormError message={error} />
        <button type="submit" disabled={busy} className="btn-primary btn-lg w-full">{busy ? g.submitting : fill(g.submit, { amount: formatCop(value) })}</button>
        <p className="text-center text-[12px] text-muted">{t.payments.secure}</p>
      </form>

      <div className="order-1 lg:order-2 lg:sticky lg:top-28 lg:self-start">
        <p className="eyebrow mb-3">{g.preview}</p>
        <GiftCardVisual restaurant={site.name} label={g.cardLabel} amount={value || amount} to={form.recipientName || undefined} from={form.purchaserName ? `${g.from} ${form.purchaserName}` : undefined} message={form.message || undefined} />
        <div id="condiciones" className="mt-8 scroll-mt-28">
          <h2 className="text-sm font-semibold">{g.termsTitle}</h2>
          <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-muted">
            {g.termsList.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />{x}</li>)}
          </ul>
          <a href={href("/legal/terminos")} className="mt-3 inline-block text-[13px] font-semibold underline underline-offset-2">{t.nav.terms}</a>
        </div>
      </div>
    </div>
  );
}
