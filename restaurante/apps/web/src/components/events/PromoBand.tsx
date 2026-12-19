import Link from "next/link";
import { ArrowRight, StarIcon, TicketIcon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";

/** Llamados a eventos privados y tarjetas de regalo (al final de la agenda y de las fichas). */
export function PromoBand({ lang, t, show = { private: true, gift: true } }: { lang: Locale; t: Dictionary["events"]; show?: { private: boolean; gift: boolean } }) {
  const items = [
    show.private && { Icon: StarIcon, title: t.privateTitle, text: t.privateText, cta: t.privateCta, href: "/eventos-privados", tone: "bg-inverse text-on-inverse" },
    show.gift && { Icon: TicketIcon, title: t.giftTitle, text: t.giftText, cta: t.giftCta, href: "/tarjetas-regalo", tone: "bg-accent text-on-accent" },
  ].filter(Boolean) as { Icon: typeof StarIcon; title: string; text: string; cta: string; href: string; tone: string }[];
  if (!items.length) return null;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {items.map(({ Icon, title, text, cta, href, tone }) => (
        <Link key={href} href={localizePath(href, lang)} className={`group rounded-card p-8 lg:p-10 ${tone}`}>
          <Icon className="h-8 w-8 opacity-80" strokeWidth={1.3} />
          <h2 className="h-display mt-6 text-3xl">{title}</h2>
          <p className="mt-3 max-w-md leading-relaxed opacity-85">{text}</p>
          <span className="mt-6 inline-flex items-center gap-2 font-semibold">
            {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      ))}
    </div>
  );
}
