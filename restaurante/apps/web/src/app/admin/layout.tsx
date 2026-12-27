import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "../globals.css";
import { AdminShell } from "@/components/admin/AdminShell";
import { AuthProvider } from "@/components/admin/auth";
import { getSite } from "@/lib/site-server";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["SOFT", "opsz"] });

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite("es");
  return { title: { default: `Panel · ${site.name}`, template: `%s · Panel ${site.name}` }, robots: { index: false, follow: false } };
}

/**
 * Panel de administración: raíz propia (sin encabezado ni pie del sitio), solo en español
 * y siempre con el tema Casa Leña para que se lea igual sin importar el tema del sitio.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite("es");
  return (
    <html lang="es-CO" data-theme="casual" className={`${manrope.variable} ${fraunces.variable}`}>
      <body>
        <AuthProvider always>
          <AdminShell restaurantName={site.name}>{children}</AdminShell>
        </AuthProvider>
      </body>
    </html>
  );
}
