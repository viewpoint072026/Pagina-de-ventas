"use client";

import { useState } from "react";
import { CheckIcon } from "@/components/icons";
import { useSite } from "@/components/SiteProvider";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { ConsentCheck, FormError, FormField } from "./ui";

/** El tipo se envía con el valor en español que espera la API; la etiqueta va en el idioma de la página. */
const TYPES_API = ["Cumpleaños", "Evento empresarial", "Aniversario", "Matrimonio o compromiso", "Grado", "Cena privada", "Otro"];

const bogotaYmd = (addDays = 0) => new Date(Date.now() - 5 * 3_600_000 + addDays * 86_400_000).toISOString().slice(0, 10);
const EMPTY = { name: "", email: "", phone: "", company: "", eventType: TYPES_API[0], date: "", guests: 20, budget: "", locationSlug: "", message: "" };

/** Formulario de cotización de eventos privados. */
export function PrivateEventForm() {
  const { lang, t, href } = useI18n();
  const { site } = useSite();
  const f = t.privateEvents.form;
  const [form, setForm] = useState(EMPTY);
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  if (sentTo) {
    return (
      <div role="status" className="card p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok/12 text-ok"><CheckIcon className="h-7 w-7" /></span>
        <h2 className="h-display mt-5 text-3xl">{f.successTitle}</h2>
        <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">{fill(f.successText, { email: sentTo })}</p>
        <button
          type="button"
          className="btn-ghost mt-6"
          onClick={() => {
            setForm(EMPTY);
            setAccept(false);
            setSentTo(null);
          }}
        >
          {f.another}
        </button>
      </div>
    );
  }

  return (
    <form
      className="card space-y-5 p-6 sm:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        try {
          await api("/private-events", {
            method: "POST",
            json: { ...form, guests: Number(form.guests), budget: form.budget ? Number(form.budget.replace(/\D/g, "")) : null, locale: lang, acceptTerms: accept },
          });
          setSentTo(form.email);
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="h-display text-3xl">{f.title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={f.type}>
          {(id) => (
            <select id={id} className="field" value={form.eventType} onChange={set("eventType")}>
              {TYPES_API.map((v, i) => <option key={v} value={v}>{t.privateEvents.types[i]}</option>)}
            </select>
          )}
        </FormField>
        <FormField label={f.date}>{(id) => <input id={id} type="date" required min={bogotaYmd(2)} max={bogotaYmd(366)} className="field" value={form.date} onChange={set("date")} />}</FormField>
        <FormField label={f.guests} hint={f.guestsHint}>{(id, d) => <input id={id} aria-describedby={d} type="number" required min={8} max={300} className="field" value={form.guests} onChange={set("guests")} />}</FormField>
        {site.locations.length > 1 ? (
          <FormField label={f.location}>
            {(id) => (
              <select id={id} className="field" value={form.locationSlug} onChange={set("locationSlug")}>
                <option value="">{f.anyLocation}</option>
                {site.locations.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
              </select>
            )}
          </FormField>
        ) : (
          <FormField label={f.budget} hint={f.budgetHint}>{(id, d) => <input id={id} aria-describedby={d} inputMode="numeric" className="field" value={form.budget} onChange={set("budget")} />}</FormField>
        )}
      </div>
      {site.locations.length > 1 && <FormField label={f.budget} hint={f.budgetHint}>{(id, d) => <input id={id} aria-describedby={d} inputMode="numeric" placeholder="$ 3.000.000" className="field" value={form.budget} onChange={set("budget")} />}</FormField>}
      <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
        <FormField label={f.name}>{(id) => <input id={id} required minLength={2} autoComplete="name" className="field" value={form.name} onChange={set("name")} />}</FormField>
        <FormField label={f.company}>{(id) => <input id={id} autoComplete="organization" className="field" value={form.company} onChange={set("company")} />}</FormField>
        <FormField label={f.email}>{(id) => <input id={id} type="email" required autoComplete="email" className="field" value={form.email} onChange={set("email")} />}</FormField>
        <FormField label={f.phone}>{(id) => <input id={id} type="tel" required autoComplete="tel" placeholder="300 123 4567" className="field" value={form.phone} onChange={set("phone")} />}</FormField>
      </div>
      <FormField label={f.message}>{(id) => <textarea id={id} maxLength={1500} placeholder={f.messagePlaceholder} className="field-area" value={form.message} onChange={set("message")} />}</FormField>
      <ConsentCheck checked={accept} onChange={setAccept} before={t.events.form.accept} linkText={t.events.form.policy} href={href("/legal/privacidad")} />
      <FormError message={error} />
      <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? f.submitting : f.submit}</button>
    </form>
  );
}
