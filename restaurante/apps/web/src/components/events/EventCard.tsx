import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ClockIcon, PinIcon } from "@/components/icons";
import type { Locale } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { eventDate, eventTime, type SiteEvent } from "@/lib/events";
import { cx, formatCop } from "@/lib/format";

/** Estado de cupos para la etiqueta de la tarjeta. */
export function seatsBadge(e: SiteEvent, t: Dictionary["events"]) {
  if (e.status === "CANCELLED") return { text: t.cancelled, tone: "bg-danger/10 text-danger" };
  if (e.seatsLeft === 0) return { text: t.soldOut, tone: "bg-fg text-bg" };
  if (e.seatsLeft != null && e.seatsLeft <= 5) return { text: fill(t.lastSeats, { n: String(e.seatsLeft) }), tone: "bg-primary text-on-primary" };
  if (e.seatsLeft != null) return { text: fill(t.seatsLeft, { n: String(e.seatsLeft) }), tone: "bg-bg/90 text-fg" };
  return null;
}

export const priceText = (e: SiteEvent, t: Dictionary["events"]) => (e.price === 0 ? t.free : `${formatCop(e.price)} ${t.perPerson}`);

/** Tarjeta de evento de la agenda: fecha grande, foto, resumen, precio y cupos. */
export function EventCard({ event: e, lang, t, featured = false }: { event: SiteEvent; lang: Locale; t: Dictionary["events"]; featured?: boolean }) {
  const href = localizePath(`/eventos/${e.slug}`, lang);
  const badge = seatsBadge(e, t);
  // El destacado va directamente bajo el título de la página; los demás, bajo el título de su mes.
  const Heading = featured ? "h2" : "h3";
  const day = eventDate(e.startsAt, lang, { day: "numeric" });
  const month = eventDate(e.startsAt, lang, { month: "short" }).replace(".", "");
  return (
    <article className={cx("group card relative flex flex-col overflow-hidden", featured && "lg:flex-row")}>
      <div className={cx("relative aspect-[16/10] overflow-hidden bg-surface-2", featured && "lg:aspect-auto lg:w-3/5")}>
        {e.image && <Image src={e.image} alt="" fill sizes={featured ? "(min-width: 1024px) 60vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"} priority={featured} fetchPriority={featured ? "high" : undefined} className={cx("object-cover transition-transform duration-[1.2s] group-hover:scale-105", e.status === "CANCELLED" && "opacity-50 grayscale")} />}
        <div className="absolute top-4 left-4 flex flex-col items-center rounded-btn bg-bg/95 px-3 py-2 text-fg shadow-sm backdrop-blur">
          <span className="h-display text-2xl leading-none">{day}</span>
          <span className="text-[11px] font-semibold tracking-[0.14em] uppercase">{month}</span>
        </div>
        {badge && <span className={cx("tag absolute top-4 right-4 backdrop-blur", badge.tone)}>{badge.text}</span>}
      </div>
      <div className={cx("flex flex-1 flex-col p-6", featured && "lg:justify-center lg:p-10")}>
        <p className="eyebrow mb-2 capitalize">{eventDate(e.startsAt, lang, { weekday: "long" })}</p>
        <Heading className={cx("h-display", featured ? "text-3xl lg:text-4xl" : "text-2xl")}>
          <Link href={href} className="card-link">
            {e.title}
          </Link>
        </Heading>
        <p className="mt-3 leading-relaxed text-muted">{e.summary}</p>
        <ul className="mt-5 space-y-1.5 text-sm text-muted">
          <li className="flex items-center gap-2"><ClockIcon className="h-4 w-4 shrink-0" /> {eventTime(e.startsAt, lang)} – {eventTime(e.endsAt, lang)}</li>
          {e.location && <li className="flex items-center gap-2"><PinIcon className="h-4 w-4 shrink-0" /> {e.location.name}</li>}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-4 pt-6">
          <p className="font-semibold">{priceText(e, t)}</p>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            {e.open ? t.register : t.details} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </article>
  );
}
