"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { api, ApiError } from "@/lib/api";
import { Honeypot, PrivacyCheckbox, type SendState } from "./FormBits";

const SUBJECTS = ["general", "reservas", "pedidos", "eventos", "trabajo", "proveedores", "prensa"] as const;

/** Formulario de contacto: el mensaje llega al panel (/admin/mensajes) y al correo del restaurante. */
export function ContactForm({ initialSubject }: { initialSubject?: string }) {
  const { t, lang } = useI18n();
  const f = t.contact.form;
  const empty = { name: "", email: "", phone: "", subject: SUBJECTS.includes(initialSubject as never) ? initialSubject! : "general", message: "" };
  const [form, setForm] = useState(empty);
  const [accept, setAccept] = useState(false);
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<SendState>("idle");
  const [errors, setErrors] = useState<Partial<Record<keyof typeof empty | "privacy" | "form", string>>>({});
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((v) => ({ ...v, [k]: e.target.value }));

  if (state === "sent") {
    return (
      <div role="status" className="card p-8">
        <p className="h-display text-2xl">{f.success}</p>
        <p className="mt-2 text-muted">{f.successText}</p>
        <button
          type="button"
          className="btn-outline btn-sm mt-6"
          onClick={() => {
            setForm(empty);
            setAccept(false);
            setState("idle");
          }}
        >
          {f.another}
        </button>
      </div>
    );
  }

  const err = (k: keyof typeof errors) =>
    errors[k] ? (
      <p id={`c-${k}-err`} className="error-text">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: keyof typeof errors) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `c-${k}-err` } : {});

  return (
    <form
      noValidate
      className="relative grid gap-5 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const next: typeof errors = {};
        if (form.name.trim().length < 2) next.name = t.forms.required;
        if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = t.forms.invalidEmail;
        if (form.message.trim().length < 10) next.message = t.forms.required;
        if (!accept) next.privacy = t.forms.privacyRequired;
        setErrors(next);
        if (Object.keys(next).length) return;
        setState("sending");
        try {
          await api("/content/contact", { method: "POST", json: { ...form, phone: form.phone || undefined, locale: lang, acceptPrivacy: true, website } });
          setState("sent");
        } catch (e2) {
          setState("error");
          setErrors({ form: lang === "es" && e2 instanceof ApiError && e2.status === 400 ? e2.message : t.forms.error });
        }
      }}
    >
      <div>
        <label htmlFor="c-name" className="label">{f.name}</label>
        <input id="c-name" autoComplete="name" className="field" value={form.name} onChange={set("name")} {...aria("name")} />
        {err("name")}
      </div>
      <div>
        <label htmlFor="c-email" className="label">{f.email}</label>
        <input id="c-email" type="email" autoComplete="email" className="field" value={form.email} onChange={set("email")} {...aria("email")} />
        {err("email")}
      </div>
      <div>
        <label htmlFor="c-phone" className="label">{f.phone}</label>
        <input id="c-phone" type="tel" autoComplete="tel" inputMode="tel" className="field" value={form.phone} onChange={set("phone")} />
      </div>
      <div>
        <label htmlFor="c-subject" className="label">{f.subject}</label>
        <select id="c-subject" className="field" value={form.subject} onChange={set("subject")}>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>{t.contact.subjects[s]}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="c-message" className="label">{f.message}</label>
        <textarea id="c-message" rows={6} maxLength={2000} className="field-area" placeholder={form.subject === "eventos" ? t.contact.eventsHint : f.messagePlaceholder} value={form.message} onChange={set("message")} {...aria("message")} />
        {err("message")}
      </div>
      <div className="sm:col-span-2">
        <PrivacyCheckbox checked={accept} onChange={setAccept} error={Boolean(errors.privacy)} />
      </div>
      <Honeypot value={website} onChange={setWebsite} />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={state === "sending"} className="btn-primary">
          {state === "sending" ? t.forms.sending : f.submit}
        </button>
        {errors.form && <p role="alert" className="text-[13px] text-danger">{errors.form}</p>}
      </div>
    </form>
  );
}
