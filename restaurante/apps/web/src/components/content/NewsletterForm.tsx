"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import { Honeypot, PrivacyCheckbox, type SendState } from "./FormBits";

/** Suscripción al boletín (pie de página e inicio). */
export function NewsletterForm({ className, onInverse }: { className?: string; onInverse?: boolean }) {
  const { t, lang } = useI18n();
  // El inicio y el pie de página lo muestran a la vez: cada uno necesita su propio id.
  const id = useId();
  const [email, setEmail] = useState("");
  const [accept, setAccept] = useState(false);
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<SendState>("idle");
  const [error, setError] = useState<string | null>(null);

  if (state === "sent") {
    return (
      <p role="status" className={cx("text-[15px] font-semibold", className)}>
        {t.newsletter.success}
      </p>
    );
  }

  return (
    <form
      className={cx("relative", className)}
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (!/^\S+@\S+\.\S+$/.test(email)) return setError(t.forms.invalidEmail);
        if (!accept) return setError(t.forms.privacyRequired);
        setState("sending");
        try {
          await api("/content/newsletter", { method: "POST", json: { email, locale: lang, acceptPrivacy: true, website } });
          setState("sent");
        } catch (err) {
          setState("error");
          setError(lang === "es" ? errorMessage(err) : t.forms.error);
        }
      }}
    >
      <label htmlFor={id} className="sr-only">
        {t.newsletter.label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.newsletter.placeholder}
          className={cx("field sm:flex-1", onInverse && "border-on-inverse/25 bg-transparent text-on-inverse placeholder:text-inverse-muted")}
        />
        <button type="submit" disabled={state === "sending"} className="btn-primary shrink-0">
          {state === "sending" ? t.forms.sending : t.newsletter.submit}
        </button>
      </div>
      <div className="mt-3">
        <PrivacyCheckbox checked={accept} onChange={setAccept} />
      </div>
      <Honeypot value={website} onChange={setWebsite} />
      {error && (
        <p role="alert" className={cx("mt-2 text-[13px]", onInverse ? "text-highlight" : "text-danger")}>
          {error}
        </p>
      )}
    </form>
  );
}
