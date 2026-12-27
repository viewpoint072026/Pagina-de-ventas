import type { Metadata, Viewport } from "next";
import "../globals.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileActionBar } from "@/components/layout/MobileActionBar";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { fraunces, manrope } from "@/fonts";
import { archivo, cormorant } from "@/fonts/temas";
import { LOCALES, LOCALE_TAGS } from "@/i18n/config";
import { clientDictionary } from "@/i18n/client";
import { I18nProvider } from "@/i18n/I18nProvider";
import { resolveLocale } from "@/i18n/server";
import { FavoritesProvider } from "@/components/account/FavoritesProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { CartProvider } from "@/components/orders/CartProvider";
import { SiteProvider } from "@/components/SiteProvider";
import { SITE_URL } from "@/lib/site";
import { getSite } from "@/lib/site-server";
import { THEME_CONFIG } from "@/lib/themes";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

/**
 * Base para todas las páginas. Cada página indexable define lo suyo con pageMetadata (src/lib/seo.ts);
 * aquí no va enlace canónico, para que las que no se indexan (404, pago…) no hereden el del inicio.
 */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${site.name} · ${site.tagline || t.meta.tagline}`, template: `%s · ${site.name}` },
    description: site.description || t.meta.description,
    applicationName: site.name,
    formatDetection: { telephone: false },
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
        <I18nProvider lang={lang} dict={clientDictionary(t)}>
          <SiteProvider site={site}>
          <AuthProvider>
          <FavoritesProvider>
          <CartProvider>
          <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[90] focus:rounded-btn focus:bg-fg focus:px-4 focus:py-2 focus:text-bg">
            {t.a11y.skipToContent}
          </a>
          <Header />
          <main id="contenido" tabIndex={-1} className="min-h-[60vh] outline-none">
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
