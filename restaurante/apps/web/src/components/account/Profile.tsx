"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FormError, FormField } from "@/components/events/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { PASSWORD_RULE } from "@/lib/account";
import { api, errorMessage, refreshSession, type User } from "@/lib/api";
import { PHONE_RULE } from "@/lib/reservations";
import { SectionTitle } from "./AccountShell";
import { authError, PasswordField } from "./AuthForms";

const Done = ({ children }: { children: React.ReactNode }) => <p role="status" className="rounded-btn border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">{children}</p>;

export function Profile() {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <>
      <SectionTitle>{t.account.nav.profile}</SectionTitle>
      {user && <div className="max-w-2xl space-y-6"><Details user={user} /><Password /></div>}
    </>
  );
}

function Details({ user }: { user: User }) {
  const { t } = useI18n();
  const a = t.account;
  const { setUser } = useAuth();
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? "", locale: user.locale === "en" ? "en" : "es", marketingOptIn: user.marketingOptIn });
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: boolean }>({});
  const set = (k: "firstName" | "lastName" | "phone" | "locale") => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <form
      className="card space-y-5 p-5 sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (form.phone.trim() && !PHONE_RULE.test(form.phone.replace(/[\s().-]/g, ""))) return setState({ error: a.auth.errors.phone });
        setState({ busy: true });
        try {
          setUser(await api<User>("/me", { method: "PATCH", json: form }));
          setState({ done: true });
        } catch (err) {
          setState({ error: errorMessage(err) });
        }
      }}
    >
      <h2 className="text-lg font-semibold">{a.profile.title}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={a.auth.firstName}>{(id) => <input id={id} required maxLength={60} autoComplete="given-name" className="field" value={form.firstName} onChange={set("firstName")} />}</FormField>
        <FormField label={a.auth.lastName}>{(id) => <input id={id} required maxLength={60} autoComplete="family-name" className="field" value={form.lastName} onChange={set("lastName")} />}</FormField>
        <FormField label={a.auth.email} hint={a.profile.emailNote} className="sm:col-span-2">{(id, by) => <input id={id} aria-describedby={by} type="email" readOnly className="field bg-surface-2/60 text-muted" value={user.email} />}</FormField>
        <FormField label={a.auth.phone}>{(id) => <input id={id} type="tel" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" className="field" value={form.phone} onChange={set("phone")} />}</FormField>
        <FormField label={a.profile.language}>{(id) => <select id={id} className="field" value={form.locale} onChange={set("locale")}><option value="es">Español</option><option value="en">English</option></select>}</FormField>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={form.marketingOptIn} onChange={(e) => setForm({ ...form, marketingOptIn: e.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" /> {a.auth.marketing}
      </label>
      <FormError message={state.error ?? null} />
      {state.done && <Done>{a.saved}</Done>}
      <button type="submit" disabled={state.busy} className="btn-primary">{state.busy ? a.saving : a.save}</button>
    </form>
  );
}

function Password() {
  const { t } = useI18n();
  const a = t.account;
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: boolean }>({});
  return (
    <form
      className="card space-y-5 p-5 sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!PASSWORD_RULE.test(next)) return setState({ error: a.auth.errors.password });
        setState({ busy: true });
        try {
          // Se renueva la sesión antes: así un 401 solo puede significar que la contraseña actual no es correcta.
          if (!(await refreshSession())) return setState({ error: a.auth.errors.generic });
          await api("/auth/change-password", { method: "POST", json: { currentPassword: current, newPassword: next } });
          setCurrent("");
          setNext("");
          setState({ done: true });
        } catch (err) {
          setState({ error: authError(err, t, a.auth.errors.current) });
        }
      }}
    >
      <h2 className="text-lg font-semibold">{a.profile.passwordTitle}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <PasswordField label={a.auth.currentPassword} autoComplete="current-password" value={current} onChange={setCurrent} />
        <PasswordField label={a.auth.newPassword} hint={a.auth.passwordHint} autoComplete="new-password" value={next} onChange={setNext} />
      </div>
      <FormError message={state.error ?? null} />
      {state.done && <Done>{a.profile.passwordDone}</Done>}
      <button type="submit" disabled={state.busy} className="btn-outline">{state.busy ? a.saving : a.profile.passwordSave}</button>
    </form>
  );
}
