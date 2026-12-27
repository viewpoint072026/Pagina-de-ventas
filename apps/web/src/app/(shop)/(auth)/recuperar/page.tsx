"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <>
      <p className="eyebrow">Recuperar acceso</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">¿Olvidaste tu contraseña?</h1>
      {sent ? (
        <div className="mt-8 border border-line bg-white p-6 text-sm">
          <p>Si existe una cuenta con <strong>{email}</strong>, te enviamos un enlace para crear una nueva contraseña. Vence en 30 minutos.</p>
          <p className="mt-3 text-mute">Revisa también la carpeta de spam.</p>
        </div>
      ) : (
        <form
          className="mt-8 space-y-5"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Escribe un correo válido");
            setLoading(true);
            try {
              await api("/auth/forgot-password", { method: "POST", json: { email } });
              setSent(true);
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setLoading(false);
            }
          }}
        >
          <p className="text-sm text-mute">Escribe el correo de tu cuenta y te enviaremos un enlace seguro.</p>
          <div>
            <label className="label" htmlFor="email">Correo electrónico</label>
            <input id="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          {error && <p className="text-sm text-sale">{error}</p>}
          <button disabled={loading} className="btn-primary w-full">{loading ? "Enviando…" : "Enviar enlace"}</button>
        </form>
      )}
      <p className="mt-8 text-sm"><Link href="/ingresar" className="underline underline-offset-4">Volver a iniciar sesión</Link></p>
    </>
  );
}
