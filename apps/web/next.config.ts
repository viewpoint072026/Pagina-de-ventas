import path from "node:path";
import type { NextConfig } from "next";

const api = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000");
const media = process.env.NEXT_PUBLIC_MEDIA_HOST ? new URL(process.env.NEXT_PUBLIC_MEDIA_HOST) : null;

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
        ],
      },
    ];
  },
};

export default nextConfig;
