"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, refreshSession, setAccessToken, setSessionLostHandler, type AuthResponse, type User } from "@/lib/api";

/** Marca en el navegador de que aquí hay una sesión. No es un secreto: solo evita preguntarle a la API en cada visita anónima. */
const HINT = "restaurante_sesion";

const readHint = () => {
  try {
    return window.localStorage.getItem(HINT) !== null;
  } catch {
    return false;
  }
};
const writeHint = (on: boolean) => {
  try {
    if (on) window.localStorage.setItem(HINT, String(Date.now()));
    else window.localStorage.removeItem(HINT);
  } catch {
    // Sin almacenamiento la sesión dura lo que dure la pestaña.
  }
};

export type RegisterData = { email: string; password: string; firstName: string; lastName: string; phone?: string; acceptTerms: boolean; marketingOptIn: boolean; locale: "es" | "en" };

type Ctx = {
  user: User | null;
  /** true hasta saber si hay sesión. */
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: RegisterData) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
};

const AuthCtx = createContext<Ctx | null>(null);

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth fuera de AuthProvider");
  return c;
}

/**
 * Sesión del sitio y del panel: se restaura con la cookie de refresh al cargar y se mantiene igual en
 * todas las pestañas. `always` pregunta a la API aunque no haya marca (panel).
 */
export function AuthProvider({ children, always = false }: { children: React.ReactNode; always?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSessionLostHandler(() => {
      writeHint(false);
      setUser(null);
    });
    const restore = () =>
      refreshSession().then((r) => {
        if (r) writeHint(true);
        setUser(r?.user ?? null);
      });
    if (always || readHint()) void restore().finally(() => setLoading(false));
    else setLoading(false);

    // Entrar o salir en otra pestaña se refleja en esta.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== HINT) return;
      if (e.newValue === null) {
        setAccessToken(null);
        setUser(null);
      } else if (e.oldValue === null) void restore();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      setSessionLostHandler(null);
      window.removeEventListener("storage", onStorage);
    };
  }, [always]);

  const enter = useCallback((r: AuthResponse) => {
    setAccessToken(r.accessToken);
    writeHint(true);
    setUser(r.user);
    return r.user;
  }, []);
  const login = useCallback(async (email: string, password: string) => enter(await api<AuthResponse>("/auth/login", { method: "POST", json: { email, password } })), [enter]);
  const register = useCallback(async (data: RegisterData) => enter(await api<AuthResponse>("/auth/register", { method: "POST", json: data })), [enter]);
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setAccessToken(null);
    writeHint(false);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, register, logout, setUser }), [user, loading, login, register, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
