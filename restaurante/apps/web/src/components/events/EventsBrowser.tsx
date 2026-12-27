"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { monthKey, monthLabel, type SiteEvent } from "@/lib/events";
import { cx } from "@/lib/format";
import { EventCard } from "./EventCard";

/** Agenda con filtro por mes. El primer evento abierto se destaca. */
export function EventsBrowser({ events }: { events: SiteEvent[] }) {
  const { lang, t } = useI18n();
  const months = useMemo(() => [...new Set(events.map((e) => monthKey(e.startsAt)))], [events]);
  const [month, setMonth] = useState<string | null>(null);
  const shown = month ? events.filter((e) => monthKey(e.startsAt) === month) : events;
  const featured = !month ? shown.find((e) => e.open) : undefined;
  const rest = shown.filter((e) => e !== featured);
  const groups = useMemo(() => {
    const map = new Map<string, SiteEvent[]>();
    for (const e of rest) map.set(monthKey(e.startsAt), [...(map.get(monthKey(e.startsAt)) ?? []), e]);
    return [...map.entries()];
  }, [rest]);

  return (
    <>
      {months.length > 1 && (
        <div role="group" aria-label={t.events.filterLabel} className="-mx-4 mb-10 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {[null, ...months].map((m) => (
            <button
              key={m ?? "all"}
              type="button"
              aria-pressed={month === m}
              onClick={() => setMonth(m)}
              className={cx("btn btn-sm shrink-0 border", month === m ? "border-fg bg-fg text-bg" : "border-line bg-surface text-fg hover:border-fg/40")}
            >
              {m ? monthLabel(m, lang) : t.events.all}
            </button>
          ))}
        </div>
      )}
      {featured && (
        <div className="mb-14">
          <EventCard event={featured} lang={lang} t={t.events} featured />
        </div>
      )}
      {groups.map(([key, list]) => (
        <section key={key} className="mb-14 last:mb-0" aria-labelledby={`mes-${key}`}>
          <h2 id={`mes-${key}`} className="h-display mb-6 border-b border-line pb-3 text-2xl">{monthLabel(key, lang)}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((e) => <EventCard key={e.id} event={e} lang={lang} t={t.events} />)}
          </div>
        </section>
      ))}
    </>
  );
}
