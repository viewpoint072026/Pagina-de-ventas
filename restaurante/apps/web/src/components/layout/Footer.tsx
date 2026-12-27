import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { formatShifts, groupHours } from "@/lib/hours";
import { mainLocation, mapsHref, NAV_FOOTER, telHref, whatsappHref, type SiteData } from "@/lib/site";
import { FacebookIcon, InstagramIcon, MailIcon, PhoneIcon, PinIcon, TiktokIcon, WhatsAppIcon } from "../icons";
import { NewsletterForm } from "../content/NewsletterForm";
import { Logo } from "./Logo";

const SOCIAL_ICONS = { instagram: InstagramIcon, facebook: FacebookIcon, tiktok: TiktokIcon };

export function Footer({ lang, t, site }: { lang: Locale; t: Dictionary; site: SiteData }) {
  const location = mainLocation(site);
  const href = (p: string) => localizePath(p, lang);
  const dayRange = (from: number, to: number) => (from === to ? t.days[from] : `${t.days[from]} – ${t.days[to]}`);
  const columns = [
    { title: t.footer.explore, links: NAV_FOOTER.explore },
    { title: t.footer.help, links: NAV_FOOTER.help },
    { title: t.footer.legal, links: NAV_FOOTER.legal },
  ];

  return (
    <footer className="bg-inverse text-on-inverse">
      <div className="container-x grid gap-12 py-16 lg:grid-cols-[1.2fr_1fr_1fr] lg:py-20">
        <div className="max-w-sm">
          <Logo name={site.name} logoUrl={site.logoUrl} href={href("/")} homeLabel={t.a11y.home} onInverse />
          <p className="mt-5 text-[15px] leading-relaxed text-inverse-muted">{t.footer.directOrder}</p>
          <div className="mt-8">
            <p className="font-semibold">{t.newsletter.title}</p>
            <p className="mt-1 mb-3 text-sm text-inverse-muted">{t.newsletter.text}</p>
            <NewsletterForm onInverse />
          </div>
          {site.social.length > 0 && (
            <div className="mt-6">
              <p className="eyebrow mb-3 !text-inverse-muted">{t.footer.follow}</p>
              <div className="flex gap-2">
                {site.social.map((s) => {
                  const Icon = SOCIAL_ICONS[s.key];
                  return (
                    <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="grid h-10 w-10 place-items-center rounded-full border border-on-inverse/20 hover:border-on-inverse/60">
                      <Icon className="h-[18px] w-[18px]" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="eyebrow mb-4 !text-inverse-muted">{t.footer.visit}</p>
          <ul className="space-y-3 text-[15px]">
            <li>
              <a href={mapsHref(location)} target="_blank" rel="noopener noreferrer" className="flex gap-2.5 hover:text-highlight">
                <PinIcon className="mt-0.5 h-[18px] w-[18px] shrink-0" />
                <span>
                  {location.address}
                  <br />
                  {location.neighborhood ? `${location.neighborhood}, ` : ""}{location.city}
                </span>
              </a>
            </li>
            <li>
              <a href={telHref(site.phone)} className="flex items-center gap-2.5 hover:text-highlight">
                <PhoneIcon className="h-[18px] w-[18px]" /> {site.phone}
              </a>
            </li>
            <li>
              <a href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 hover:text-highlight">
                <WhatsAppIcon className="h-[18px] w-[18px]" /> WhatsApp
              </a>
            </li>
            <li>
              <a href={`mailto:${site.email}`} className="flex items-center gap-2.5 break-all hover:text-highlight">
                <MailIcon className="h-[18px] w-[18px] shrink-0" /> {site.email}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="eyebrow mb-4 !text-inverse-muted">{t.footer.hours}</p>
          <dl className="space-y-2 text-[15px]">
            {groupHours(location.hours).map((g) => (
              <div key={g.from} className="flex justify-between gap-4 border-b border-on-inverse/10 pb-2">
                <dt className="text-inverse-muted">{dayRange(g.from, g.to)}</dt>
                <dd className="text-right">{g.hours.length ? formatShifts(g.hours, lang) : t.footer.closed}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="container-x grid grid-cols-2 gap-8 border-t border-on-inverse/10 py-12 sm:grid-cols-3">
        {columns.map((c) => (
          <div key={c.title}>
            <p className="eyebrow mb-4 !text-inverse-muted">{c.title}</p>
            <ul className="space-y-2.5">
              {c.links.map((l) => (
                <li key={l.path}>
                  <Link href={href(l.path)} className="link-underline text-[15px] text-on-inverse/85 hover:text-on-inverse">
                    {t.nav[l.key]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-on-inverse/10">
        <div className="container-x grid gap-6 py-8 text-xs text-inverse-muted md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-1.5">
            <p>
              {site.legalName}{site.nit ? ` · NIT ${site.nit}` : ""}
            </p>
            <p>
              © {new Date().getFullYear()} {site.name}. {t.footer.rights}{site.isDemo ? ` ${t.footer.demo}` : ""}
            </p>
            <p>
              <a href="https://www.sic.gov.co" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-on-inverse hover:underline">
                {t.footer.sic}
              </a>
            </p>
          </div>
          <div className="space-y-2 md:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">{t.footer.payments}</p>
            <div className="flex flex-wrap gap-1.5 md:justify-end">
              {["Wompi", "Mercado Pago", "PayU", "PSE", lang === "es" ? "Contra entrega" : "Cash on delivery"].map((p) => (
                <span key={p} className="rounded-full border border-on-inverse/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
