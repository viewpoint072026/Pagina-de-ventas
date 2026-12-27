"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "@/components/store/auth";
import { useToast } from "@/components/store/toast";
import { errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";

const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

function RegisterForm() {
  const { register } = useAuth();
  const { notify } = useToast();
  const router = useRouter();
  const sp = useSearchParams();
  const n = sp.get("next");
  const next = n && n.startsWith("/") && !n.startsWith("//") ? n : "/cuenta";
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", acceptTerms: false, marketingOptIn: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!f.firstName.trim()) v.firstName = "Escribe tu nombre";
    if (!f.lastName.trim()) v.lastName = "Escribe tus apellidos";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) v.email = "Correo inválido";
    if (f.phone && !/^(\+?57)?\s?(3\d{9}|60\d{8})$/.test(f.phone.replace(/[\s-]/g, ""))) v.phone = "Celular de 10 dígitos";
    if (!PASSWORD.test(f.password)) v.password = "Mínimo 8 caracteres, con letras y números";
    if (!f.acceptTerms) v.acceptTerms = "Debes aceptar los términos";
    setErrors(v);
    if (Object.keys(v).length) return;
    setLoading(true);
    setError("");
    try {
      await register({ ...f, phone: f.phone ? f.phone.replace(/[\s-]/g, "") : undefined });
      notify("¡Bienvenido! Tu cuenta está lista.", { tone: "success" });
      router.replace(next);
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  const input = (k: "firstName" | "lastName" | "email" | "phone" | "password", label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`rg-${k}`}>{label}</label>
      <input id={`rg-${k}`} className={cx("field", errors[k] && "border-sale")} value={f[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} {...props} />
      {errors[k] && <p className="error-text">{errors[k]}</p>}
    </div>
  );

  return (
    <>
      <p className="eyebrow">Únete</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Crear cuenta</h1>
      <form className="mt-8 space-y-4" onSubmit={submit} noValidate>
        <div className="grid grid-cols-2 gap-3">
          {input("firstName", "Nombre", { autoComplete: "given-name" })}
          {input("lastName", "Apellidos", { autoComplete: "family-name" })}
        </div>
        {input("email", "Correo electrónico", { type: "email", autoComplete: "email" })}
        {input("phone", "Celular (opcional)", { type: "tel", autoComplete: "tel", placeholder: "300 123 4567" })}
        {input("password", "Contraseña", { type: "password", autoComplete: "new-password" })}
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" checked={f.acceptTerms} onChange={set("acceptTerms")} className="mt-0.5 h-4 w-4 accent-ink" />
          <span>
            Acepto los <Link href="/legal/terminos" target="_blank" className="underline">términos y condiciones</Link> y autorizo el tratamiento de mis datos según la{" "}
            <Link href="/legal/privacidad" target="_blank" className="underline">política de privacidad</Link>.
          </span>
        </label>
        {errors.acceptTerms && <p className="error-text">{errors.acceptTerms}</p>}
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" checked={f.marketingOptIn} onChange={set("marketingOptIn")} className="mt-0.5 h-4 w-4 accent-ink" />
          <span>Quiero recibir novedades y ofertas por correo.</span>
        </label>
        {error && <p role="alert" className="text-sm text-sale">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? "Creando cuenta…" : "Crear cuenta"}</button>
      </form>
      <p className="mt-8 text-sm text-mute">
        ¿Ya tienes cuenta? <Link href="/ingresar" className="font-semibold text-ink underline underline-offset-4">Inicia sesión</Link>
      </p>
    </>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
