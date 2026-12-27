import path from "node:path";
import type { NextConfig } from "next";

const api = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000");
const media = process.env.NEXT_PUBLIC_MEDIA_HOST ? new URL(process.env.NEXT_PUBLIC_MEDIA_HOST) : null;
const dev = process.env.NODE_ENV !== "production";

/**
 * Política de contenido: solo scripts propios (Next necesita 'unsafe-inline' para su arranque sin nonces),
 * llamadas a la API y formularios hacia PayU WebCheckout. Wompi y Mercado Pago son redirecciones y no la necesitan.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https: ${api.origin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${api.origin}${dev ? " ws:" : ""}`,
  "form-action 'self' https://checkout.payulatam.com https://sandbox.checkout.payulatam.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Servidor autocontenido para la imagen Docker.
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Fotografías del catálogo de demostración.
      { protocol: "https", hostname: "images.unsplash.com" },
      // Fotos subidas desde el panel (servidas por la API o por la CDN de MEDIA_PUBLIC_URL).
      { protocol: api.protocol.replace(":", "") as "http" | "https", hostname: api.hostname, port: api.port, pathname: "/media/**" },
      ...(media ? [{ protocol: media.protocol.replace(":", "") as "http" | "https", hostname: media.hostname }] : []),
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
