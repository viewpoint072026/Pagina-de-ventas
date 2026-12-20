"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/store/auth";
import { errorMessage } from "@/lib/api";

/** Solo rutas internas como destino tras iniciar sesión. */
const safeNext = (n: string | null, fallback = "/cuenta") => (n && n.startsWith("/") && !n.startsWith("//") ? n : fallback);

function LoginForm() {
  const { login, user } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) router.replace(user.role === "ADMIN" && next === "/cuenta" ? "/admin" : next);
  }, [user, next, router]);

  return (
    <>
      <p className="eyebrow">Bienvenido de nuevo</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Iniciar sesión</h1>
      <form
        className="mt-8 space-y-5"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          if (!email || !password) return setError("Escribe tu correo y contraseña");
          setLoading(true);
          try {
            await login(email, password);
          } catch (err) {
            setError(errorMessage(err));
            setLoading(false);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="email">Correo electrónico</label>
          <input id="email" type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Contraseña</label>
            <Link href="/recuperar" className="mb-1.5 text-xs underline underline-offset-4">¿La olvidaste?</Link>
          </div>
          <input id="password" type="password" autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-sale">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? "Ingresando…" : "Ingresar"}</button>
      </form>
      <p className="mt-8 text-sm text-mute">
        ¿No tienes cuenta?{" "}
        <Link href={`/registro${next !== "/cuenta" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline underline-offset-4">Crear una cuenta</Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
