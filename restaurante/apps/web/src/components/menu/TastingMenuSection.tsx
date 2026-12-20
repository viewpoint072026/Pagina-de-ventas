import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { localizePath } from "@/i18n/routes";
import { formatCop } from "@/lib/format";
import type { TastingMenu } from "@/lib/menu";
import { CalendarIcon, WineIcon } from "../icons";

/** Menú de degustación: tiempos numerados con su maridaje, precio por persona y botón para reservar. */
export function TastingMenuSection({ menu, lang, t, reservations }: { menu: TastingMenu; lang: Locale; t: Dictionary; reservations: boolean }) {
  return (
    <section id={`degustacion-${menu.slug}`} className="scroll-mt-24 bg-inverse text-on-inverse">
      <div className="container-x grid gap-12 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:py-24">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow mb-4 !text-highlight">{t.menu.tastingEyebrow}</p>
          <h2 className="h-display text-4xl sm:text-5xl">{menu.name}</h2>
          <p className="mt-5 max-w-md leading-relaxed text-inverse-muted">{menu.description}</p>
          <p className="mt-8 flex items-baseline gap-2">
            <span className="h-display text-4xl tabular-nums">{formatCop(menu.price)}</span>
            <span className="text-sm text-inverse-muted">{t.menu.tastingPerPerson}</span>
          </p>
          {menu.pairingPrice != null && (
            <p className="mt-2 inline-flex items-center gap-2 text-sm text-inverse-muted">
              <WineIcon className="h-4 w-4" /> {fill(t.menu.pairingPrice, { price: formatCop(menu.pairingPrice) })}
            </p>
          )}
          {reservations && (
            <div className="mt-8">
              <Link href={localizePath("/reservas", lang)} className="btn-primary">
                <CalendarIcon className="h-4 w-4" /> {t.menu.tastingReserve}
              </Link>
            </div>
          )}
        </div>
        <ol className="divide-y divide-on-inverse/10 border-y border-on-inverse/10">
          {menu.courses.map((c) => (
            <li key={c.position} className="grid grid-cols-[3rem_1fr] gap-4 py-6 sm:grid-cols-[4rem_1fr]">
              <span className="h-display text-3xl text-highlight tabular-nums" aria-label={fill(t.menu.course, { n: String(c.position) })}>
                {String(c.position).padStart(2, "0")}
              </span>
              <div>
                <h3 className="text-lg font-semibold">{c.name}</h3>
                <p className="mt-1 leading-relaxed text-inverse-muted">{c.description}</p>
                {c.pairing && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-on-inverse/80">
                    <WineIcon className="h-3.5 w-3.5" /> <span className="sr-only">{t.menu.pairing}: </span>
                    {c.pairing}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
