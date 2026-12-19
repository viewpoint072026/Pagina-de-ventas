"use client";

import { useEffect, useState } from "react";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { cx } from "@/lib/format";
import { formatTime, openStatus, type OpenStatus as Status } from "@/lib/hours";
import { useSite } from "../SiteProvider";

/**
 * «Abierto ahora · Cierra a las 22:00». Se calcula en el navegador (la página es estática)
 * y se actualiza cada minuto; antes de montarse ocupa su espacio sin texto para no saltar.
 */
export function OpenStatus({ className, compact }: { className?: string; compact?: boolean }) {
  const { t, lang } = useI18n();
  const [status, setStatus] = useState<Status | null>(null);
  const { location } = useSite();

  useEffect(() => {
    const tick = () => setStatus(openStatus(location.hours, new Date(), location.specialDays));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [location]);

  if (!status) return <span className={cx("inline-block h-4 w-40", className)} aria-hidden="true" />;

  let detail = "";
  if (status.open) detail = fill(t.status.closesAt, { time: formatTime(status.closesAt, lang) });
  else if (status.opensAt) {
    const day = status.opensInDays === 0 ? t.status.today : status.opensInDays === 1 ? t.status.tomorrow : t.days[status.opensDay].toLowerCase();
    detail = fill(t.status.opensAt, { day, time: formatTime(status.opensAt, lang) });
  }

  return (
    <span className={cx("inline-flex items-center gap-2", className)} role="status">
      <span className="relative flex h-2 w-2">
        {status.open && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60 motion-reduce:hidden" />}
        <span className={cx("relative inline-flex h-2 w-2 rounded-full", status.open ? "bg-ok" : "bg-danger")} />
      </span>
      <span className="font-semibold">{status.open ? t.status.openNow : t.status.closedNow}</span>
      {!compact && detail && <span className="opacity-80">· {detail}</span>}
    </span>
  );
}
