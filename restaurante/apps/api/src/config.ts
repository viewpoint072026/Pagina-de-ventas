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
 * Las pasarelas de pago (tarea 6) siguen las mismas reglas de la tienda; la tarea 5 las reutiliza para pedidos.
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
    /** Interfaz de red donde escucha la API. Vacío: todas. El instalador de Windows usa 127.0.0.1. */
    host: process.env.HOST || undefined,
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
    payments: loadPaymentsConfig(env),
    storage: {
      dir: process.env.STORAGE_LOCAL_DIR ?? (env === "test" ? "/tmp/restaurante-test-storage" : "./storage"),
      /** Base pública de los archivos subidos. Por defecto la API los sirve en /media. */
      publicUrl: trimSlash(process.env.MEDIA_PUBLIC_URL ?? `${apiPublicUrl}/media`),
      maxImageBytes: 5 * 1024 * 1024,
    },
  };
}

export const CONFIG = Symbol("CONFIG");

/**
 * Pasarelas de pago (las mismas de la tienda). Cada una se activa solo si tiene sus credenciales
 * en el entorno: sin ellas no se ofrece. No hay modo simulado.
 * `payAtVenue` permite apartar cupos de eventos pagados para pagar al llegar (sin cobro en línea).
 */
export function loadPaymentsConfig(env: string) {
  const isProd = env === "production";
  const wompiEnv = (process.env.WOMPI_ENV ?? "sandbox").toLowerCase();
  const payuEnv = (process.env.PAYU_ENV ?? "sandbox").toLowerCase();
  const cfg = {
    payAtVenue: {
      enabled: (process.env.PAYMENT_PAY_AT_VENUE_ENABLED ?? "true") === "true",
      /** Tope por inscripción para pagar en el restaurante (COP). */
      maxTotal: Number(process.env.PAYMENT_PAY_AT_VENUE_MAX_TOTAL ?? 600_000),
    },
    /** Pedidos contra entrega (o al recoger): se pagan en efectivo o datáfono. */
    cod: {
      enabled: (process.env.PAYMENT_COD_ENABLED ?? "true") === "true",
      /** Tope por pedido para pagar contra entrega (COP). */
      maxTotal: Number(process.env.PAYMENT_COD_MAX_TOTAL ?? 300_000),
    },
    /** Minutos que se aparta un cupo o un pedido mientras la persona paga en línea. */
    holdMinutes: Number(process.env.PAYMENT_HOLD_MINUTES ?? 30),
    wompi: {
      publicKey: process.env.WOMPI_PUBLIC_KEY ?? "",
      integritySecret: process.env.WOMPI_INTEGRITY_SECRET ?? "",
      eventsSecret: process.env.WOMPI_EVENTS_SECRET ?? "",
      checkoutUrl: process.env.WOMPI_CHECKOUT_URL ?? "https://checkout.wompi.co/p/",
      env: wompiEnv,
    },
    mercadopago: {
      accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN ?? "",
      webhookSecret: process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "",
      apiUrl: trimSlash(process.env.MERCADOPAGO_API_URL ?? "https://api.mercadopago.com"),
    },
    payu: {
      merchantId: process.env.PAYU_MERCHANT_ID ?? "",
      accountId: process.env.PAYU_ACCOUNT_ID ?? "",
      apiKey: process.env.PAYU_API_KEY ?? "",
      env: payuEnv,
      checkoutUrl:
        process.env.PAYU_CHECKOUT_URL ??
        (payuEnv === "production" ? "https://checkout.payulatam.com/ppp-web-gateway-payu/" : "https://sandbox.checkout.payulatam.com/ppp-web-gateway-payu/"),
    },
  };
  if (!Number.isInteger(cfg.holdMinutes) || cfg.holdMinutes < 5) throw new Error("PAYMENT_HOLD_MINUTES debe ser un entero mayor o igual a 5");
  if (isProd) {
    if (cfg.wompi.publicKey && !cfg.wompi.publicKey.startsWith("pub_prod_")) throw new Error("WOMPI_PUBLIC_KEY debe ser de producción (pub_prod_)");
    if (cfg.wompi.publicKey && (!cfg.wompi.integritySecret || !cfg.wompi.eventsSecret)) throw new Error("Faltan WOMPI_INTEGRITY_SECRET y WOMPI_EVENTS_SECRET");
    if (cfg.mercadopago.accessToken && !cfg.mercadopago.webhookSecret) throw new Error("Falta MERCADOPAGO_WEBHOOK_SECRET");
    if (cfg.payu.merchantId && payuEnv !== "production") throw new Error("PAYU_ENV debe ser production en producción");
  }
  return cfg;
}
