/**
 * Cliente de la API para el navegador (igual que en la tienda): el access token vive solo en
 * memoria y el refresh token en una cookie httpOnly; ante un 401 renueva la sesión y repite.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001").replace(/\/$/, "");

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN";
  locale: string;
  marketingOptIn: boolean;
  createdAt: string;
};
export type AuthResponse = { user: User; accessToken: string };

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: string[]) {
    super(message);
  }
}

let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

/** Aviso cuando el servidor cierra la sesión (venció, se revocó o la cuenta se suspendió). */
let onSessionLost: (() => void) | null = null;
export const setSessionLostHandler = (fn: (() => void) | null) => {
  onSessionLost = fn;
};

let refreshing: Promise<AuthResponse | null> | null = null;

export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async (r) => {
      if (!r.ok) {
        accessToken = null;
        if (r.status === 401 || r.status === 403) onSessionLost?.();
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

export async function api<T>(path: string, init: RequestInit & { json?: unknown; retry?: boolean } = {}): Promise<T> {
  const { json, retry = true, ...rest } = init;
  // Recién cargada la página la sesión puede estar renovándose: se espera para que lo enviado quede en la cuenta.
  if (refreshing && !path.startsWith("/auth/")) await refreshing;
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...rest, headers, credentials: "include", body: json !== undefined ? JSON.stringify(json) : rest.body });
  } catch {
    throw new ApiError(0, "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.");
  }
  if (res.status === 401 && retry && accessToken && !path.startsWith("/auth/")) {
    // Si la sesión ya no existe se repite sin ella: lo público sigue como invitado y lo privado responde 401.
    await refreshSession();
    return api<T>(path, { ...init, retry: false });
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

export const errorMessage = (e: unknown) => (e instanceof ApiError && e.details && e.details.length > 1 ? e.details.join(" · ") : e instanceof Error ? e.message : "Algo salió mal. Inténtalo de nuevo.");
