import type { User } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type AuthResponse = { user: User; accessToken: string };

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: string[]) {
    super(message);
  }
}

/** El access token vive solo en memoria; el refresh token va en una cookie httpOnly. */
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const hasAccessToken = () => Boolean(accessToken);

let refreshing: Promise<AuthResponse | null> | null = null;

export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async (r) => {
      if (!r.ok) {
        accessToken = null;
        return null;
      }
      const data = (await r.json()) as AuthResponse;
      accessToken = data.accessToken;
      return data;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Cliente del navegador: añade el token, renueva la sesión ante un 401 y normaliza errores. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown; retry?: boolean } = {}): Promise<T> {
  const { json, retry = true, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...rest, headers, credentials: "include", body: json !== undefined ? JSON.stringify(json) : rest.body });
  } catch {
    throw new ApiError(0, "No pudimos conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.");
  }
  if (res.status === 401 && retry && accessToken && !path.startsWith("/auth/")) {
    if (await refreshSession()) return api<T>(path, { ...init, retry: false });
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const list = Array.isArray(body.message) ? (body.message as string[]) : undefined;
    const msg = list?.[0] ?? body.message ?? (res.status === 429 ? "Demasiados intentos. Espera un momento." : "Algo salió mal. Inténtalo de nuevo.");
    throw new ApiError(res.status, msg, list);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const errorMessage = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Algo salió mal. Inténtalo de nuevo.");
