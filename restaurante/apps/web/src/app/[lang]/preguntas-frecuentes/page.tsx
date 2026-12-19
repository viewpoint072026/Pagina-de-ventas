import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";
import { PageHeader } from "@/components/ui/Section";
import { localizePath } from "@/i18n/routes";
import { alternates, resolveLocale } from "@/i18n/server";
import { whatsappHref } from "@/lib/site";
import { getSite } from "@/lib/site-server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await resolveLocale(params);
  return { title: t.faq.title, description: t.faq.lead, alternates: alternates("/preguntas-frecuentes", lang) };
}

/** Preguntas frecuentes en acordeón (<details>, sin JavaScript) con datos estructurados FAQPage. */
export default async function FaqPage({ params }: Props) {
  const { lang, t } = await resolveLocale(params);
  const site = await getSite(lang);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: t.faq.groups.flatMap((g) => g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } }))),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHeader title={t.faq.title} lead={t.faq.lead} />
      <div className="container-x section-y grid gap-12 lg:grid-cols-[220px_1fr] lg:gap-16">
        <nav aria-label={t.faq.title} className="hidden lg:block">
          <ul className="sticky top-28 space-y-2 text-sm">
            {t.faq.groups.map((g, i) => (
              <li key={g.title}>
                <a href={`#grupo-${i + 1}`} className="hover:text-primary">{g.title}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-3xl space-y-14">
          {t.faq.groups.map((g, i) => (
            <section key={g.title} id={`grupo-${i + 1}`} className="scroll-mt-28">
              <h2 className="h-display text-3xl">{g.title}</h2>
              <div className="mt-5 divide-y divide-line border-y border-line">
                {g.items.map((item) => (
                  <details key={item.q} className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
                      {item.q}
                      <ChevronRight className="h-5 w-5 shrink-0 transition-transform group-open:rotate-90" />
                    </summary>
                    <p className="pb-5 leading-relaxed text-muted">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
          <div className="card p-8">
            <h2 className="h-display text-2xl">{t.faq.stillTitle}</h2>
            <p className="mt-2 text-muted">{t.faq.stillText}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-primary">WhatsApp</a>
              <Link href={localizePath("/contacto", lang)} className="btn-outline">{t.nav.contact}</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
