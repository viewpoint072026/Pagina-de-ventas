"use client";

import { useState } from "react";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/format";
import { Honeypot, PrivacyCheckbox, type SendState } from "./FormBits";

const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z";

/** Formulario de reseña: entra por moderar y se publica cuando el restaurante la aprueba en el panel. */
export function ReviewForm() {
  const { t, lang } = useI18n();
  const f = t.reviews.form;
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [accept, setAccept] = useState(false);
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<SendState>("idle");
  const [errors, setErrors] = useState<Partial<Record<"name" | "rating" | "body" | "privacy" | "form", string>>>({});

  if (state === "sent") {
    return (
      <div role="status" className="card p-8">
        <p className="h-display text-2xl">{f.success}</p>
        <p className="mt-2 text-muted">{f.successText}</p>
        <button
          type="button"
          className="btn-outline btn-sm mt-6"
          onClick={() => {
            setRating(0);
            setTitle("");
            setBody("");
            setState("idle");
          }}
        >
          {f.another}
        </button>
      </div>
    );
  }

  const shown = hover || rating;
  return (
    <form
      noValidate
      className="relative card grid gap-5 p-6 sm:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        const next: typeof errors = {};
        if (name.trim().length < 2) next.name = t.forms.required;
        if (!rating) next.rating = t.forms.required;
        if (body.trim().length < 10) next.body = t.forms.required;
        if (!accept) next.privacy = t.forms.privacyRequired;
        setErrors(next);
        if (Object.keys(next).length) return;
        setState("sending");
        try {
          await api("/content/reviews", { method: "POST", json: { authorName: name, rating, title: title || undefined, body, locale: lang, acceptPrivacy: true, website } });
          setState("sent");
        } catch (e2) {
          setState("error");
          setErrors({ form: lang === "es" && e2 instanceof ApiError && e2.status === 400 ? e2.message : t.forms.error });
        }
      }}
    >
      <fieldset>
        <legend className="label">{f.rating}</legend>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="peer sr-only" />
              <span className="sr-only">{fill(t.reviews.ratingLabel, { n: String(n) })}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true" className={cx("h-9 w-9 rounded-sm transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary", n <= shown ? "text-oro" : "text-line")}>
                <path d={STAR} fill="currentColor" />
              </svg>
            </label>
          ))}
        </div>
        {errors.rating && <p className="error-text">{errors.rating}</p>}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="r-name" className="label">{f.name}</label>
          <input id="r-name" autoComplete="given-name" maxLength={60} className="field" placeholder={f.namePlaceholder} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name) || undefined} />
          {errors.name && <p className="error-text">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="r-title" className="label">{f.title}</label>
          <input id="r-title" maxLength={80} className="field" placeholder={f.titlePlaceholder} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="r-body" className="label">{f.body}</label>
        <textarea id="r-body" rows={5} maxLength={1200} className="field-area" placeholder={f.bodyPlaceholder} value={body} onChange={(e) => setBody(e.target.value)} aria-invalid={Boolean(errors.body) || undefined} />
        {errors.body && <p className="error-text">{errors.body}</p>}
      </div>
      <PrivacyCheckbox checked={accept} onChange={setAccept} error={Boolean(errors.privacy)} />
      <Honeypot value={website} onChange={setWebsite} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={state === "sending"} className="btn-primary">
          {state === "sending" ? t.forms.sending : f.submit}
        </button>
        {errors.form && <p role="alert" className="text-[13px] text-danger">{errors.form}</p>}
      </div>
    </form>
  );
}
