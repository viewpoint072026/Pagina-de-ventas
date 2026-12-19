"use client";

import { useEffect, useMemo, useState } from "react";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import { bogotaDate, formatTime } from "@/lib/hours";
import { groupSlots, upcomingDays, type Availability, type ReservationOptions } from "@/lib/reservations";
import { whatsappHref } from "@/lib/site";

export type Selection = { location: string; partySize: number; date: string; time: string | null; area: string | null };
type Loc = ReservationOptions["locations"][number];

const STRIP_DAYS = 14;
const QUICK_PARTY = [1, 2, 3, 4, 5, 6, 7, 8];

export const partyLabel = (t: ReturnType<typeof useI18n>["t"], n: number) => (n === 1 ? t.reservations.partyOne : fill(t.reservations.partyMany, { n: String(n) }));

/** Sede, número de personas y día. */
export function WhenPicker({ options, value, onChange }: { options: ReservationOptions; value: Selection; onChange: (v: Selection) => void }) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  const loc = options.locations.find((l) => l.slug === value.location) ?? options.locations[0];
  const days = useMemo(() => upcomingDays(loc.hours, loc.specialDays, STRIP_DAYS), [loc]);
  const maxDate = bogotaDate(new Date(), options.maxDaysAhead);
  const inStrip = days.some((d) => d.date === value.date);
  const set = (patch: Partial<Selection>) => onChange({ ...value, time: null, ...patch });
  const weekday = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { weekday: "short", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { month: "short", timeZone: "UTC" });

  return (
    <div className="space-y-8">
      {options.locations.length > 1 && (
        <fieldset>
          <legend className="label text-base">{r.location}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.locations.map((l) => (
              <label key={l.slug} className={cx("flex cursor-pointer flex-col rounded-card border px-4 py-3 transition-colors", l.slug === loc.slug ? "border-primary bg-primary/5" : "border-line bg-surface hover:border-fg/40")}>
                <input type="radio" name="location" className="sr-only" checked={l.slug === loc.slug} onChange={() => set({ location: l.slug, area: null })} />
                <span className="font-semibold">{l.name}</span>
                <span className="text-[13px] text-muted">{[l.neighborhood, l.city].filter(Boolean).join(", ")}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="label text-base">{r.party}</legend>
        <div className="flex flex-wrap gap-2">
          {QUICK_PARTY.filter((n) => n <= options.maxPartySize).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={value.partySize === n}
              aria-label={partyLabel(t, n)}
              onClick={() => set({ partySize: n })}
              className={cx("h-12 w-12 rounded-full border text-[15px] font-semibold transition-colors", value.partySize === n ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-fg/50")}
            >
              {n}
            </button>
          ))}
          {options.maxPartySize > QUICK_PARTY.length && (
            <select
              aria-label={r.morePeople}
              value={value.partySize > QUICK_PARTY.length ? value.partySize : ""}
              onChange={(e) => e.target.value && set({ partySize: Number(e.target.value) })}
              className={cx("field h-12 w-auto rounded-full pr-8", value.partySize > QUICK_PARTY.length && "border-primary")}
            >
              <option value="">{r.morePeople}…</option>
              {Array.from({ length: options.maxPartySize - QUICK_PARTY.length }, (_, i) => QUICK_PARTY.length + i + 1).map((n) => (
                <option key={n} value={n}>{partyLabel(t, n)}</option>
              ))}
            </select>
          )}
        </div>
        <p className="mt-2 text-[13px] text-muted">
          {fill(r.largeGroup, { n: String(options.maxPartySize) }).split("WhatsApp")[0]}
          {options.whatsapp ? (
            <a className="link-underline font-semibold text-fg" href={whatsappHref(options.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          ) : "WhatsApp"}
          {fill(r.largeGroup, { n: String(options.maxPartySize) }).split("WhatsApp")[1]}
        </p>
      </fieldset>

      <fieldset>
        <legend className="label text-base">{r.date}</legend>
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {days.map((d, i) => {
            const selected = d.date === value.date;
            const day = new Date(`${d.date}T12:00:00Z`);
            const top = i === 0 ? r.today : i === 1 ? r.tomorrow : weekday.format(day).replace(".", "");
            return (
              <button
                key={d.date}
                type="button"
                disabled={d.closed}
                aria-pressed={selected}
                title={d.closed ? (d.note ?? r.closed) : undefined}
                onClick={() => set({ date: d.date })}
                className={cx(
                  "flex w-[4.5rem] shrink-0 snap-start flex-col items-center rounded-card border py-2.5 transition-colors",
                  selected ? "border-primary bg-primary text-on-primary" : "border-line bg-surface hover:border-fg/50",
                  d.closed && "cursor-not-allowed opacity-45 hover:border-line",
                )}
              >
                <span className="text-[11px] font-semibold tracking-wide uppercase">{top}</span>
                <span className="h-display text-2xl leading-tight">{day.getUTCDate()}</span>
                <span className="text-[11px]">{d.closed ? r.closed : month.format(day).replace(".", "")}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <label htmlFor="other-date" className="text-[13px] font-semibold">{r.otherDate}</label>
          <input
            id="other-date"
            type="date"
            className={cx("field h-10 w-auto", !inStrip && "border-primary")}
            min={days[0].date}
            max={maxDate}
            value={inStrip ? "" : value.date}
            onChange={(e) => e.target.value && set({ date: e.target.value })}
          />
        </div>
      </fieldset>
    </div>
  );
}

/** Disponibilidad del día; se recarga cuando cambian sede, día o personas. */
export function useAvailability(location: string, date: string, party: number) {
  const { lang } = useI18n();
  const [state, setState] = useState<{ key: string; data: Availability | null; error: string | null }>({ key: "", data: null, error: null });
  const key = `${location}|${date}|${party}|${lang}`;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    api<Availability>(`/reservations/availability?location=${encodeURIComponent(location)}&date=${date}&party=${party}&lang=${lang}`)
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e) => alive && setState({ key, data: null, error: errorMessage(e) }));
    return () => {
      alive = false;
    };
  }, [key, location, date, party, lang, tick]);
  const fresh = state.key === key;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, loading: !fresh, reload: () => setTick((n) => n + 1) };
}

/**
 * Zona y hora. Las franjas sin cupo se muestran tachadas: al tocarlas se ofrece la lista de espera
 * para esa hora (lo que más se pierde en un formulario de reservas es la gente que no encuentra mesa).
 */
export function TimePicker({
  value,
  onChange,
  onWaitlist,
}: {
  value: Selection;
  onChange: (v: Selection) => void;
  onWaitlist: (time: string | null) => void;
}) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  const { data, error, loading } = useAvailability(value.location, value.date, value.partySize);

  if (loading) return <div className="space-y-3" aria-busy="true"><p className="text-sm text-muted">{r.loadingSlots}</p><div className="skeleton h-12" /><div className="skeleton h-12" /></div>;
  if (error) return <p role="alert" className="rounded-btn border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>;
  if (!data) return null;

  const usable = (s: Availability["slots"][number]) => (value.area ? s.areas.includes(value.area) : s.areas.length > 0);
  const anyOpen = data.slots.some(usable);
  const areaFits = (a: Availability["areas"][number]) => value.partySize <= a.maxPartySize;

  if (data.closed || data.slots.length === 0) {
    return (
      <div className="card p-6">
        <p className="font-semibold">{data.closed ? (data.note ?? r.closedDay) : fill(r.noSlots, { n: partyLabel(t, value.partySize).toLowerCase() })}</p>
        <p className="mt-1 text-sm text-muted">{r.pickAnotherDay}</p>
        {!data.closed && <button type="button" className="btn-outline btn-sm mt-4" onClick={() => onWaitlist(null)}>{r.joinWaitlist}</button>}
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {data.areas.length > 1 && (
        <fieldset>
          <legend className="label text-base">{r.area}</legend>
          <div className="flex flex-wrap gap-2">
            {[{ slug: null as string | null, name: r.anyArea, maxPartySize: 99 }, ...data.areas].map((a) => {
              const on = value.area === a.slug;
              const disabled = a.slug !== null && !areaFits(a);
              return (
                <button
                  key={a.slug ?? "any"}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  onClick={() => onChange({ ...value, area: a.slug, time: value.time && data.slots.find((s) => s.time === value.time && (a.slug ? s.areas.includes(a.slug) : s.areas.length)) ? value.time : null })}
                  className={cx("h-10 rounded-full border px-4 text-sm font-semibold transition-colors", on ? "border-fg bg-fg text-bg" : "border-line bg-surface hover:border-fg/50", disabled && "cursor-not-allowed opacity-40")}
                >
                  {a.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {data.tooLarge ? (
        <p className="text-sm text-muted">{r.tooLarge}</p>
      ) : (
        <fieldset>
          <legend className="label text-base">{r.time}</legend>
          <div className="space-y-5">
            {groupSlots(data.slots).map((g) => (
              <div key={g.moment}>
                <p className="mb-2 text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">{r.moments[g.moment]}</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                  {g.slots.map((s) => {
                    const ok = usable(s);
                    const on = ok && value.time === s.time;
                    const label = formatTime(s.time, lang);
                    return (
                      <button
                        key={s.time}
                        type="button"
                        aria-pressed={on}
                        aria-label={ok ? label : `${label}, ${r.full}. ${r.joinWaitlist}`}
                        onClick={() => (ok ? onChange({ ...value, time: s.time }) : onWaitlist(s.time))}
                        className={cx(
                          "flex h-12 flex-col items-center justify-center rounded-btn border text-[14px] font-semibold tabular-nums transition-colors",
                          on ? "border-primary bg-primary text-on-primary" : ok ? "border-line bg-surface hover:border-primary" : "border-dashed border-line bg-transparent text-muted",
                        )}
                      >
                        <span className={cx(!ok && "line-through")}>{label}</span>
                        {!ok && <span className="text-[10px] font-medium no-underline">{r.full}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {!anyOpen && (
            <div className="mt-5 rounded-card border border-line bg-surface-2/60 p-4 text-sm">
              <p className="font-semibold">{fill(r.noSlots, { n: partyLabel(t, value.partySize).toLowerCase() })}</p>
              <p className="mt-1 text-muted">{r.pickAnotherDay}</p>
              <button type="button" className="btn-outline btn-sm mt-3" onClick={() => onWaitlist(null)}>{r.joinWaitlist}</button>
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
}

/** «sábado, 19 de diciembre» en el idioma de la página. */
export function longDate(ymd: string, lang: "es" | "en") {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
}
