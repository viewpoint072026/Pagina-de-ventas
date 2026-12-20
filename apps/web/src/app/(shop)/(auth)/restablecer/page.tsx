"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, errorMessage } from "@/lib/api";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  if (!token) return <p className="text-sm text-sale">El enlace no es válido. <Link href="/recuperar" className="underline">Pide uno nuevo</Link>.</p>;
  return done ? (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Contraseña actualizada</h1>
      <p className="mt-3 text-sm text-mute">Por seguridad cerramos tus otras sesiones.</p>
      <Link href="/ingresar" className="btn-primary mt-8 w-full">Iniciar sesión</Link>
    </>
  ) : (
    <>
      <p className="eyebrow">Recuperar acceso</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Nueva contraseña</h1>
      <form
        className="mt-8 space-y-5"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(password)) return setError("Mínimo 8 caracteres, con letras y números");
          if (password !== confirm) return setError("Las contraseñas no coinciden");
          setLoading(true);
          try {
            await api("/auth/reset-password", { method: "POST", json: { token, password } });
            setDone(true);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setLoading(false);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="pw">Nueva contraseña</label>
          <input id="pw" type="password" autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pw2">Confirmar contraseña</label>
          <input id="pw2" type="password" autoComplete="new-password" className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <p className="text-sm text-sale">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? "Guardando…" : "Guardar contraseña"}</button>
      </form>
    </>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
