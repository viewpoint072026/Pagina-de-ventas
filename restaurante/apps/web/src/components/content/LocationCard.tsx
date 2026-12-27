import type { Locale } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/content";
import { bogotaDate, formatShifts, shiftsOn } from "@/lib/hours";
import { mapsHref, telHref, whatsappHref, type SiteLocation } from "@/lib/site";
import { cx } from "@/lib/format";
import { PhoneIcon, PinIcon, WhatsAppIcon } from "../icons";
import { MapEmbed } from "./MapEmbed";

const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Sede con dirección, horario semanal (resalta hoy), fechas especiales, cómo llegar, parqueadero y mapa. */
export function LocationCard({ location, lang, t, fallbackPhone, fallbackWhatsapp, showMap = true }: { location: SiteLocation; lang: Locale; t: Dictionary; fallbackPhone: string; fallbackWhatsapp: string; showMap?: boolean }) {
  const today = new Date(`${bogotaDate()}T12:00:00-05:00`).getUTCDay();
  const phone = location.phone ?? fallbackPhone;
  const whatsapp = location.whatsapp ?? fallbackWhatsapp;
  const upcoming = location.specialDays.filter((d) => d.date >= bogotaDate()).slice(0, 4);
  return (
    <article className={cx("grid gap-8", showMap && "lg:grid-cols-[1fr_1.1fr]")}>
      <div>
        {location.isMain && <p className="eyebrow mb-2">{t.locations.main}</p>}
        <h2 className="h-display text-3xl sm:text-4xl">{location.name}</h2>
        <a href={mapsHref(location)} target="_blank" rel="noopener noreferrer" className="mt-4 flex gap-2.5 text-[15px] hover:text-primary">
          <PinIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {location.address}
            {location.neighborhood ? ` · ${location.neighborhood}` : ""}
            <br />
            {location.city}, {location.department}
          </span>
        </a>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={telHref(phone)} className="btn-outline btn-sm">
            <PhoneIcon className="h-4 w-4" /> {phone}
          </a>
          <a href={whatsappHref(whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
            <WhatsAppIcon className="h-4 w-4" /> WhatsApp
          </a>
        </div>

        <h3 className="mt-8 text-sm font-semibold tracking-wide uppercase">{t.locations.hours}</h3>
        <table className="mt-3 w-full max-w-md text-[15px]">
          <tbody>
            {WEEK.map((d) => {
              const isToday = d === today;
              const hours = location.hours[d];
              return (
                <tr key={d} className={cx("border-b border-line last:border-0", isToday && "font-semibold text-primary")}>
                  <th scope="row" className="py-2 pr-4 text-left font-[inherit]">
                    {t.days[d]}
                    {isToday && <span className="sr-only"> ({t.locations.today})</span>}
                  </th>
                  <td className="py-2 text-right tabular-nums">{hours.length ? formatShifts(hours, lang) : t.locations.closed}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {upcoming.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-semibold tracking-wide uppercase">{t.locations.special}</h3>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {upcoming.map((d) => {
                const day = shiftsOn(location.hours, d.date, location.specialDays);
                return (
                  <li key={d.date}>
                    <span className="font-semibold text-fg">{formatDate(`${d.date}T12:00:00-05:00`, lang, { weekday: "short", day: "numeric", month: "short" })}</span>
                    {": "}
                    {d.closed || !day.length ? t.locations.specialClosed : formatShifts(day, lang)}
                    {d.note ? ` · ${d.note}` : ""}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {(location.directions || location.parking) && (
          <dl className="mt-6 grid gap-4 text-[15px] sm:grid-cols-2">
            {location.directions && (
              <div>
                <dt className="text-sm font-semibold tracking-wide uppercase">{t.locations.directions}</dt>
                <dd className="mt-1 leading-relaxed text-muted">{location.directions}</dd>
              </div>
            )}
            {location.parking && (
              <div>
                <dt className="text-sm font-semibold tracking-wide uppercase">{t.locations.parking}</dt>
                <dd className="mt-1 leading-relaxed text-muted">{location.parking}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
      {showMap && <MapEmbed location={location} title={fill(t.locations.map, { name: location.name })} openLabel={t.locations.openMap} className="min-h-80" />}
    </article>
  );
}
