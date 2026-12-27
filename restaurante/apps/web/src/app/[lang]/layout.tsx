import type { Metadata, Viewport } from "next";
import { Archivo, Cormorant_Garamond, Fraunces, Manrope } from "next/font/google";
import "../globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileActionBar } from "@/components/layout/MobileActionBar";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { LOCALES, LOCALE_TAGS, OG_LOCALES } from "@/i18n/config";
import { I18nProvider } from "@/i18n/I18nProvider";
import { alternates, resolveLocale } from "@/i18n/server";
import { FavoritesProvider } from "@/components/account/FavoritesProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { CartProvider } from "@/components/orders/CartProvider";
import { SiteProvider } from "@/components/SiteProvider";
import { SITE_URL } from "@/lib/site";
import { getSite } from "@/lib/site-server";
import { THEME_CONFIG } from "@/lib/themes";

// Texto: Manrope (la misma de la tienda). Títulos según el tema: Fraunces (casual y café),
// Cormorant Garamond (gourmet) y Archivo (rápida). Solo se precargan las del tema por defecto.
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["SOFT", "opsz"] });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-cormorant", display: "swap", preload: false });
const archivo = Archivo({ subsets: ["latin"], weight: ["600", "800", "900"], variable: "--font-archivo", display: "swap", preload: false });

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  const tagline = site.tagline || t.meta.tagline;
  const description = site.description || t.meta.description;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${site.name} · ${tagline}`, template: `%s · ${site.name}` },
    description,
    applicationName: site.name,
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: OG_LOCALES[lang],
      alternateLocale: LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALES[l]),
      title: `${site.name} · ${tagline}`,
      description,
    },
    twitter: { card: "summary_large_image" },
    alternates: alternates("/", lang),
  };
}

export async function generateViewport({ params }: { params: Promise<{ lang: string }> }): Promise<Viewport> {
  const { lang } = await resolveLocale(params);
  const site = await getSite(lang);
  return { themeColor: THEME_CONFIG[site.theme].themeColor, width: "device-width", initialScale: 1, viewportFit: "cover" };
}

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, t } = await resolveLocale(params);
  // Nombre, contacto, horario y tema vienen del panel (/admin/configuracion y /admin/sedes).
  const site = await getSite(lang);
  return (
    <html lang={LOCALE_TAGS[lang]} data-theme={site.theme} className={`${manrope.variable} ${fraunces.variable} ${cormorant.variable} ${archivo.variable}`}>
      <body>
        <I18nProvider lang={lang} dict={t}>
          <SiteProvider site={site}>
          <AuthProvider>
          <FavoritesProvider>
          <CartProvider>
          <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[90] focus:rounded-btn focus:bg-fg focus:px-4 focus:py-2 focus:text-bg">
            {t.a11y.skipToContent}
          </a>
          <Header />
          <main id="contenido" className="min-h-[60vh]">
            {children}
          </main>
          <Footer lang={lang} t={t} site={site} />
          <MobileActionBar />
          <WhatsAppButton />
          </CartProvider>
          </FavoritesProvider>
          </AuthProvider>
          </SiteProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
