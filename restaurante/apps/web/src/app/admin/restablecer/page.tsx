"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { AuthCard } from "../AuthCard";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!token) return <p className="text-sm">El enlace está incompleto. <Link href="/admin/recuperar" className="text-primary hover:underline">Pide uno nuevo</Link>.</p>;
  if (done) {
    return (
      <div className="space-y-4 text-sm">
        <p role="status">Listo: tu contraseña cambió y cerramos las demás sesiones.</p>
        <Link href="/admin/ingresar" className="btn-primary btn-sm">Ingresar</Link>
      </div>
    );
  }
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (password !== confirm) return setError("Las contraseñas no coinciden");
        setBusy(true);
        setError(null);
        try {
          await api("/auth/reset-password", { method: "POST", json: { token, password } });
          setDone(true);
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label htmlFor="pw" className="label">Nueva contraseña</label>
        <input id="pw" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="field" />
        <p className="mt-1 text-[12px] text-muted">Mínimo 8 caracteres, con letras y números.</p>
      </div>
      <div>
        <label htmlFor="pw2" className="label">Repítela</label>
        <input id="pw2" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="field" />
      </div>
      {error && <p role="alert" className="error-text">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">Guardar contraseña</button>
    </form>
  );
}

export default function AdminReset() {
  return (
    <AuthCard title="Crea una nueva contraseña">
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthCard>
  );
}
