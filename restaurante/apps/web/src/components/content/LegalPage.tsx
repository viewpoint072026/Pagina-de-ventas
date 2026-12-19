import { PageHeader } from "@/components/ui/Section";
import type { Locale } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/content";
import { mainLocation, type SiteData } from "@/lib/site";

/** Fecha de la última revisión de los textos legales. */
export const LEGAL_UPDATED = "2026-12-19T12:00:00-05:00";

type LegalDoc = { title: string; lead: string; sections: { title: string; body: string }[] };

/** Página legal con los datos del restaurante que se configuran en el panel (razón social, NIT, dirección). */
export function LegalPage({ doc, t, site, lang }: { doc: LegalDoc; t: Dictionary; site: SiteData; lang: Locale }) {
  const l = mainLocation(site);
  const values = {
    name: site.name,
    legalName: site.legalName || site.name,
    nit: site.nit || "—",
    address: `${l.address}, ${l.city}`,
    email: site.email,
    phone: site.phone,
  };
  return (
    <>
      <PageHeader eyebrow={fill(t.legal.updated, { date: formatDate(LEGAL_UPDATED, lang) })} title={doc.title} lead={fill(doc.lead, values)} />
      <div className="container-x section-y">
        <div className="max-w-3xl">
          {site.isDemo && <p className="mb-10 rounded-btn border border-oro/50 bg-oro/10 px-4 py-3 text-sm">{t.legal.template}</p>}
          <div className="space-y-9">
            {doc.sections.map((s) => (
              <section key={s.title}>
                <h2 className="h-display text-2xl">{s.title}</h2>
                <p className="mt-3 leading-relaxed text-fg/85">{fill(s.body, values)}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
