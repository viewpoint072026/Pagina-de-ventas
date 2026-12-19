"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { AuthCard } from "../AuthCard";

export default function AdminForgot() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <AuthCard title="Recupera tu contraseña" lead="Te enviamos un enlace de un solo uso que vence en 30 minutos.">
      {sent ? (
        <div className="space-y-4 text-sm">
          <p role="status">Si el correo tiene una cuenta, en unos minutos recibirás el enlace. Revisa también la carpeta de spam.</p>
          <Link href="/admin/ingresar" className="btn-outline btn-sm">Volver a ingresar</Link>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              await api("/auth/forgot-password", { method: "POST", json: { email } });
              setSent(true);
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <label htmlFor="email" className="label">Correo</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
          </div>
          {error && <p role="alert" className="error-text">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">Enviar enlace</button>
          <Link href="/admin/ingresar" className="block text-center text-[13px] text-primary hover:underline">Volver a ingresar</Link>
        </form>
      )}
    </AuthCard>
  );
}
