export type AppConfig = ReturnType<typeof loadConfig>;

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable de entorno ${name}`);
  return v;
}

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const trimSlash = (v: string) => v.replace(/\/$/, "");

/**
 * Configuración de la API leída del entorno: sesiones (JWT), correo y fotos subidas.
 * Las tareas 5 y 6 agregan las pasarelas de pago con las mismas reglas de la tienda.
 * Los datos visibles del restaurante (nombre, contacto, tema, sedes…) no van aquí: se editan en el panel.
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
  const accessSecret = required("JWT_ACCESS_SECRET");
  if (isProd && (accessSecret.length < 32 || accessSecret.startsWith("change-me"))) {
    throw new Error("JWT_ACCESS_SECRET inseguro para producción");
  }
  const mailDriver = (process.env.MAIL_DRIVER ?? (isProd ? "smtp" : "console")).toLowerCase();
  if (!["console", "smtp"].includes(mailDriver)) throw new Error(`MAIL_DRIVER desconocido: ${mailDriver}`);
  if (isProd && mailDriver !== "smtp") throw new Error("En producción MAIL_DRIVER debe ser smtp");
  const smtpUrl = process.env.SMTP_URL;
  if (mailDriver === "smtp" && !smtpUrl) throw new Error("Falta la variable de entorno SMTP_URL (MAIL_DRIVER=smtp)");
  const apiPublicUrl = trimSlash(process.env.API_PUBLIC_URL ?? `http://localhost:${port}`);
  return {
    env,
    isProd,
    port,
    webOrigins,
    /** URL pública del sitio: enlaces de correos y retornos de las pasarelas. */
    webUrl: trimSlash(process.env.PUBLIC_WEB_URL ?? webOrigins[0]),
    /** URL pública de la API: webhooks de las pasarelas y archivos subidos. */
    apiPublicUrl,
    /** Nombre usado en correos y registros si aún no hay configuración en la base. */
    restaurantName: process.env.RESTAURANT_NAME ?? "Casa Leña",
    accessSecret,
    accessTtl: process.env.ACCESS_TOKEN_TTL ?? "15m",
    refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
    resetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES ?? 30),
    maxFailedLogins: 5,
    lockMinutes: 15,
    mail: {
      driver: mailDriver as "console" | "smtp",
      smtpUrl,
      from: process.env.MAIL_FROM ?? "Casa Leña <no-reply@restaurante.local>",
      replyTo: process.env.MAIL_REPLY_TO || undefined,
    },
    storage: {
      dir: process.env.STORAGE_LOCAL_DIR ?? (env === "test" ? "/tmp/restaurante-test-storage" : "./storage"),
      /** Base pública de los archivos subidos. Por defecto la API los sirve en /media. */
      publicUrl: trimSlash(process.env.MEDIA_PUBLIC_URL ?? `${apiPublicUrl}/media`),
      maxImageBytes: 5 * 1024 * 1024,
    },
  };
}

export const CONFIG = Symbol("CONFIG");
