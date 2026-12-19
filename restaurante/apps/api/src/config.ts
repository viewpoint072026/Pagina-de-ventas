export type AppConfig = ReturnType<typeof loadConfig>;

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const trimSlash = (v: string) => v.replace(/\/$/, "");

/**
 * Configuración de la API leída del entorno. La tarea 2 agrega sesiones (JWT), correo y almacenamiento;
 * las tareas 5 y 6 agregan las pasarelas de pago con las mismas reglas de la tienda.
 */
export function loadConfig() {
  const env = process.env.NODE_ENV ?? "development";
  const isProd = env === "production";
  const port = Number(process.env.PORT ?? 4001);
  if (!Number.isInteger(port) || port <= 0) throw new Error(`PORT inválido: ${process.env.PORT}`);
  const webOrigins = list(process.env.WEB_ORIGIN ?? "http://localhost:3001");
  if (webOrigins.length === 0) throw new Error("WEB_ORIGIN no puede estar vacío");
  if (isProd && webOrigins.some((o) => o.startsWith("http://localhost"))) {
    throw new Error("En producción WEB_ORIGIN debe ser el dominio público del sitio");
  }
  return {
    env,
    isProd,
    port,
    webOrigins,
    /** URL pública del sitio: enlaces de correos y retornos de las pasarelas. */
    webUrl: trimSlash(process.env.PUBLIC_WEB_URL ?? webOrigins[0]),
    /** URL pública de la API: webhooks de las pasarelas y archivos subidos. */
    apiPublicUrl: trimSlash(process.env.API_PUBLIC_URL ?? `http://localhost:${port}`),
    restaurantName: process.env.RESTAURANT_NAME ?? "Casa Leña",
  };
}

export const CONFIG = Symbol("CONFIG");
