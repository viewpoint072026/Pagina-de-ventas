"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ConsentCheck, FormError, FormField } from "@/components/events/ui";
import type { ClientDictionary } from "@/i18n/client";
import { useI18n } from "@/i18n/I18nProvider";
import { PASSWORD_RULE, safeNext } from "@/lib/account";
import { api, ApiError } from "@/lib/api";
import { PHONE_RULE } from "@/lib/reservations";

/** Los mensajes de sesión de la API están en español: aquí se traducen por su código. */
export function authError(e: unknown, t: ClientDictionary, on401: string): string {
  const x = t.account.auth.errors;
  const status = e instanceof ApiError ? e.status : -1;
  return ({ 401: on401, 403: x.locked, 409: x.exists, 429: x.tooMany } as Record<number, string>)[status] ?? x.generic;
}

function useForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Valida, envía y muestra el error que corresponda. */
  const submit = (validate: () => string | null, send: () => Promise<void>, explain: (e: unknown) => string) => async (ev: React.FormEvent) => {
    ev.preventDefault();
    const invalid = validate();
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      await send();
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

export function PasswordField({ label, value, onChange, autoComplete, hint }: { label: string; value: string; onChange: (v: string) => void; autoComplete: "current-password" | "new-password"; hint?: string }) {
  return (
    <FormField label={label} hint={hint}>
      {(id, by) => <input id={id} aria-describedby={by} type="password" required maxLength={128} autoComplete={autoComplete} className="field" value={value} onChange={(e) => onChange(e.target.value)} />}
    </FormField>
  );
}

/** Vuelve a `?next=` (o a la cuenta) cuando ya hay sesión, y conserva ese destino entre ingresar y registrarse. */
function useAfterAuth() {
  const { href } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const target = safeNext(next, href("/cuenta"));
  useEffect(() => {
    if (user) router.replace(target);
  }, [user, router, target]);
  return next ? `?next=${encodeURIComponent(target)}` : "";
}

export function SignInForm() {
  const { t, href } = useI18n();
  const a = t.account.auth;
  const { login } = useAuth();
  const query = useAfterAuth();
  const { busy, error, submit } = useForm();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <form className="space-y-5" onSubmit={submit(() => null, async () => void (await login(email.trim(), password)), (e) => authError(e, t, a.errors.credentials))}>
      <FormField label={a.email}>{(id) => <input id={id} type="email" required autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</FormField>
      <PasswordField label={a.password} autoComplete="current-password" value={password} onChange={setPassword} />
      <Link href={href("/recuperar")} className="-mt-2 block text-right text-[13px] font-semibold text-primary hover:underline">{a.forgot}</Link>
      <FormError message={error} />
      <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? a.signingIn : a.signIn}</button>
      <p className="text-center text-sm text-muted">{a.noAccount} <Link href={href("/registro") + query} className="font-semibold text-fg underline underline-offset-2">{a.signUp}</Link></p>
    </form>
  );
}

export function SignUpForm() {
  const { t, lang, href } = useI18n();
  const a = t.account.auth;
  const { register } = useAuth();
  const query = useAfterAuth();
  const { busy, error, submit } = useForm();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "" });
  const [accept, setAccept] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const phone = form.phone.replace(/[\s().-]/g, "");
  return (
    <form
      className="space-y-5"
      onSubmit={submit(
        () => (phone && !PHONE_RULE.test(phone) ? a.errors.phone : !PASSWORD_RULE.test(form.password) ? a.errors.password : null),
        async () => void (await register({ ...form, email: form.email.trim(), phone: phone || undefined, acceptTerms: accept, marketingOptIn: marketing, locale: lang })),
        (e) => authError(e, t, a.errors.generic),
      )}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={a.firstName}>{(id) => <input id={id} required maxLength={60} autoComplete="given-name" className="field" value={form.firstName} onChange={set("firstName")} />}</FormField>
        <FormField label={a.lastName}>{(id) => <input id={id} required maxLength={60} autoComplete="family-name" className="field" value={form.lastName} onChange={set("lastName")} />}</FormField>
      </div>
      <FormField label={a.email}>{(id) => <input id={id} type="email" required maxLength={254} autoComplete="email" className="field" value={form.email} onChange={set("email")} />}</FormField>
      <FormField label={a.phone}>{(id) => <input id={id} type="tel" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" className="field" value={form.phone} onChange={set("phone")} />}</FormField>
      <PasswordField label={a.password} hint={a.passwordHint} autoComplete="new-password" value={form.password} onChange={(password) => setForm({ ...form, password })} />
      <ConsentCheck checked={accept} onChange={setAccept} before={a.accept} linkText={a.policy} href={href("/legal/privacidad")} />
      <label className="flex items-start gap-3 text-[13px] leading-relaxed text-muted">
        <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" /> {a.marketing}
      </label>
      <FormError message={error} />
      <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? a.signingUp : a.signUp}</button>
      <p className="text-center text-sm text-muted">{a.haveAccount} <Link href={href("/ingresar") + query} className="font-semibold text-fg underline underline-offset-2">{a.signIn}</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const { t, href } = useI18n();
  const a = t.account.auth;
  const { busy, error, submit } = useForm();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const back = <Link href={href("/ingresar")} className="block text-center text-sm font-semibold underline underline-offset-2">{a.backToSignIn}</Link>;
  if (sent) return <div className="space-y-6"><p role="status" className="rounded-card bg-ok/10 px-4 py-3 text-sm leading-relaxed text-ok">{a.linkSent}</p>{back}</div>;
  return (
    <form
      className="space-y-5"
      onSubmit={submit(() => null, async () => {
        await api("/auth/forgot-password", { method: "POST", json: { email: email.trim() } });
        setSent(true);
      }, (e) => authError(e, t, a.errors.generic))}
    >
      <FormField label={a.email}>{(id) => <input id={id} type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</FormField>
      <FormError message={error} />
      <button type="submit" disabled={busy} className="btn-primary w-full">{a.sendLink}</button>
      {back}
    </form>
  );
}

export function ResetForm() {
  const { t, href } = useI18n();
  const a = t.account.auth;
  const token = useSearchParams().get("token") ?? "";
  const { busy, error, submit } = useForm();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <div className="space-y-6"><p role="status" className="rounded-card bg-ok/10 px-4 py-3 text-sm text-ok">{a.resetDone}</p><Link href={href("/ingresar")} className="btn-primary w-full">{a.signIn}</Link></div>;
  const again = <Link href={href("/recuperar")} className="block text-center text-sm font-semibold underline underline-offset-2">{a.askAgain}</Link>;
  if (!token) return <div className="space-y-6"><p className="text-muted">{a.resetMissing}</p>{again}</div>;
  return (
    <form
      className="space-y-5"
      onSubmit={submit(
        () => (!PASSWORD_RULE.test(password) ? a.errors.password : password !== repeat ? a.errors.mismatch : null),
        async () => {
          await api("/auth/reset-password", { method: "POST", json: { token, password } });
          setDone(true);
        },
        (e) => (e instanceof ApiError && e.status === 400 ? a.errors.link : authError(e, t, a.errors.link)),
      )}
    >
      <PasswordField label={a.newPassword} hint={a.passwordHint} autoComplete="new-password" value={password} onChange={setPassword} />
      <PasswordField label={a.repeatPassword} autoComplete="new-password" value={repeat} onChange={setRepeat} />
      <FormError message={error} />
      <button type="submit" disabled={busy} className="btn-primary w-full">{t.account.profile.passwordSave}</button>
      {again}
    </form>
  );
}
