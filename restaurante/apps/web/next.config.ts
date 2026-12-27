import path from "node:path";
import type { NextConfig } from "next";

const api = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001");
const dev = process.env.NODE_ENV !== "production";

/**
 * Política de contenido (la misma base de la tienda): scripts propios (Next necesita 'unsafe-inline'
 * para su arranque sin nonces), llamadas a la API y formularios hacia PayU WebCheckout.
 * Los mapas de las sedes se embeben desde OpenStreetMap (frame-src).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https: ${api.origin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${api.origin}${dev ? " ws:" : ""}`,
  "form-action 'self' https://checkout.payulatam.com https://sandbox.checkout.payulatam.com",
  "frame-src https://www.openstreetmap.org",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Servidor autocontenido para la imagen Docker.
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  poweredByHeader: false,
  // Título, descripción y vista previa siempre en el <head> del primer envío. Por defecto Next los manda
  // después en las páginas dinámicas (reservas, reseñas…) y algunos lectores de enlaces no los ven.
  htmlLimitedBots: /.*/,
  images: {
    // Las fotos no cambian sin cambiar de URL (las subidas llevan nombre único): se guardan un mes, no un minuto.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    // 60 para fotos de fondo con velo oscuro, donde no se nota; 75 para el resto.
    qualities: [60, 75],
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Fotografías de demostración.
      { protocol: "https", hostname: "images.unsplash.com" },
      // Fotos subidas desde el panel (tarea 2), servidas por la API.
      { protocol: api.protocol.replace(":", "") as "http" | "https", hostname: api.hostname, port: api.port, pathname: "/media/**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: csp },
          // Los navegadores solo la aplican sobre HTTPS; en local no tiene efecto.
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
