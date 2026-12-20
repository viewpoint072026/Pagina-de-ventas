import type { Dictionary } from "@/i18n/dictionaries";
import { telHref, whatsappHref, type SiteData } from "@/lib/site";

/** Aviso cuando la API no responde: la página no se cae y ofrece WhatsApp y teléfono. */
export function MenuUnavailable({ t, site }: { t: Dictionary; site: SiteData }) {
  return (
    <div className="container-x py-16">
      <div className="card mx-auto max-w-xl px-6 py-12 text-center">
        <p className="h-display text-2xl">{t.menu.unavailable}</p>
        <p className="mt-3 text-muted">{t.menu.unavailableText}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">WhatsApp</a>
          <a href={telHref(site.phone)} className="btn-outline btn-sm">{t.actions.call} · {site.phone}</a>
        </div>
      </div>
    </div>
  );
}
