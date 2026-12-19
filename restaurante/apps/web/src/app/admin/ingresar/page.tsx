"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/admin/auth";
import { errorMessage } from "@/lib/api";
import { AuthCard } from "../AuthCard";

function LoginForm() {
  const { user, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const target = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user?.role === "ADMIN") router.replace(target);
  }, [user, router, target]);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const u = await login(email, password);
          if (u.role !== "ADMIN") setError("Esta cuenta no tiene permisos de administración.");
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label htmlFor="email" className="label">Correo</label>
        <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="label">Contraseña</label>
          <Link href="/admin/recuperar" className="text-[13px] text-primary hover:underline">¿La olvidaste?</Link>
        </div>
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="field" />
      </div>
      {error && <p role="alert" className="error-text">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">{busy ? "Ingresando…" : "Ingresar"}</button>
      <p className="text-center text-[12px] text-muted">Tras 5 intentos fallidos la cuenta se bloquea 15 minutos.</p>
    </form>
  );
}

export default function AdminLogin() {
  return (
    <AuthCard title="Ingresa al panel" lead="Administra el restaurante: configuración, sedes, horarios y más.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
