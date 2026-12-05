export type AppConfig = ReturnType<typeof loadConfig>;

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable de entorno ${name}`);
  return v;
}

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const trimSlash = (v: string) => v.replace(/\/$/, "");

export function loadConfig() {
  const env = process.env.NODE_ENV ?? "development";
  const isProd = env === "production";
  const accessSecret = required("JWT_ACCESS_SECRET");
  if (isProd && (accessSecret.length < 32 || accessSecret.startsWith("change-me"))) {
    throw new Error("JWT_ACCESS_SECRET inseguro para producción");
  }
  const mailDriver = (process.env.MAIL_DRIVER ?? (isProd ? "smtp" : "console")).toLowerCase();
  if (!["console", "smtp"].includes(mailDriver)) throw new Error(`MAIL_DRIVER desconocido: ${mailDriver}`);
  if (isProd && mailDriver !== "smtp") throw new Error("En producción MAIL_DRIVER debe ser smtp");
  const smtpUrl = process.env.SMTP_URL;
  if (mailDriver === "smtp" && !smtpUrl) throw new Error("Falta la variable de entorno SMTP_URL (MAIL_DRIVER=smtp)");
  const webOrigins = list(process.env.WEB_ORIGIN ?? "http://localhost:3000");
  const port = Number(process.env.PORT ?? 4000);
  return {
    env,
    isProd,
    port,
    webOrigins,
    /** URL pública de la tienda: enlaces de correos y retornos de las pasarelas. */
    webUrl: trimSlash(process.env.PUBLIC_WEB_URL ?? webOrigins[0]),
    /** URL pública de la API: webhooks de las pasarelas y archivos subidos. */
    apiPublicUrl: trimSlash(process.env.API_PUBLIC_URL ?? `http://localhost:${port}`),
    storeName: process.env.STORE_NAME ?? "NOVA ATELIER",
    accessSecret,
    accessTtl: process.env.ACCESS_TOKEN_TTL ?? "15m",
    refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
    resetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES ?? 30),
    maxFailedLogins: 5,
    lockMinutes: 15,
    mail: {
      driver: mailDriver as "console" | "smtp",
      smtpUrl,
      from: process.env.MAIL_FROM ?? "NOVA ATELIER <no-reply@tienda.local>",
      replyTo: process.env.MAIL_REPLY_TO || undefined,
    },
    shipping: {
      /** Envío estándar gratis desde este subtotal (COP, después de descuentos). */
      freeFrom: Number(process.env.SHIPPING_FREE_FROM ?? 250_000),
      standard: Number(process.env.SHIPPING_STANDARD_COST ?? 12_900),
      express: Number(process.env.SHIPPING_EXPRESS_COST ?? 24_900),
      /** Ciudades con envío express (minúsculas, sin tildes). */
      expressCities: list(process.env.SHIPPING_EXPRESS_CITIES ?? "bogota,medellin,cali,barranquilla,bucaramanga,cartagena,pereira"),
      pickupEnabled: (process.env.SHIPPING_PICKUP_ENABLED ?? "true") === "true",
      pickupAddress: process.env.SHIPPING_PICKUP_ADDRESS ?? "Showroom · Cra. 11 #93-07, Bogotá",
    },
    /** Minutos que un pedido en línea reserva el inventario antes de cancelarse si no se paga. */
    orderPaymentTtlMinutes: Number(process.env.ORDER_PAYMENT_TTL_MINUTES ?? 60),
    payments: loadPaymentsConfig(env),
    storage: {
      dir: process.env.STORAGE_LOCAL_DIR ?? (env === "test" ? "/tmp/tienda-test-storage" : "./storage"),
      /** Base pública de los archivos subidos. Por defecto la API los sirve en /media. */
      publicUrl: trimSlash(process.env.MEDIA_PUBLIC_URL ?? `${trimSlash(process.env.API_PUBLIC_URL ?? `http://localhost:${port}`)}/media`),
      maxImageBytes: 5 * 1024 * 1024,
    },
  };
}

export const CONFIG = Symbol("CONFIG");

/**
 * Pasarelas de pago. Cada una se activa solo si tiene sus credenciales en el
 * entorno: sin ellas no aparece en el checkout. No hay modo simulado.
 * `cod` (contra entrega) no cobra nada en línea: el pedido queda pendiente
 * hasta que la tienda lo confirma.
 */
export function loadPaymentsConfig(env: string) {
  const isProd = env === "production";
  const wompiEnv = (process.env.WOMPI_ENV ?? "sandbox").toLowerCase();
  const payuEnv = (process.env.PAYU_ENV ?? "sandbox").toLowerCase();
  const cfg = {
    cod: {
      enabled: (process.env.PAYMENT_COD_ENABLED ?? "true") === "true",
      /** Tope del pedido para pago contra entrega (COP). */
      maxTotal: Number(process.env.PAYMENT_COD_MAX_TOTAL ?? 1_500_000),
    },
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
        (payuEnv === "production"
          ? "https://checkout.payulatam.com/ppp-web-gateway-payu/"
          : "https://sandbox.checkout.payulatam.com/ppp-web-gateway-payu/"),
    },
  };
  if (isProd) {
    if (cfg.wompi.publicKey && !cfg.wompi.publicKey.startsWith("pub_prod_")) throw new Error("WOMPI_PUBLIC_KEY debe ser de producción (pub_prod_)");
    if (cfg.wompi.publicKey && (!cfg.wompi.integritySecret || !cfg.wompi.eventsSecret)) throw new Error("Faltan WOMPI_INTEGRITY_SECRET y WOMPI_EVENTS_SECRET");
    if (cfg.mercadopago.accessToken && !cfg.mercadopago.webhookSecret) throw new Error("Falta MERCADOPAGO_WEBHOOK_SECRET");
    if (cfg.payu.merchantId && payuEnv !== "production") throw new Error("PAYU_ENV debe ser production en producción");
  }
  return cfg;
}
