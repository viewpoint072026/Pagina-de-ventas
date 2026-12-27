import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { whatsappHref, type SiteData } from "@/lib/site";

/** El restaurante apagó los domicilios y los pedidos para recoger. */
export function OrdersClosed({ lang, t, site }: { lang: Locale; t: Dictionary; site: SiteData }) {
  return (
    <div className="container-x py-16 text-center">
      <p className="h-display text-2xl">{t.orders.closed}</p>
      <p className="mt-3 text-muted">{t.orders.closedText}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href={localizePath("/menu", lang)} className="btn-primary">{t.actions.viewMenu}</Link>
        <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-outline">WhatsApp</a>
      </div>
    </div>
  );
}
