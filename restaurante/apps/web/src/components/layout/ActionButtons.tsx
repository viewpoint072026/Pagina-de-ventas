"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { cx } from "@/lib/format";
import { THEME_CONFIG } from "@/lib/themes";
import { useSite } from "../SiteProvider";
import { BagIcon, CalendarIcon } from "../icons";

/** Reservar y Ordenar en el orden del tema: la acción principal primero. */
export function useMainActions() {
  const { t, href } = useI18n();
  const { site } = useSite();
  const reserve = { key: "reserve", label: t.actions.reserve, href: href("/reservas"), Icon: CalendarIcon };
  const order = { key: "order", label: t.actions.order, href: href("/pedidos"), Icon: BagIcon };
  return THEME_CONFIG[site.theme].primaryAction === "order" ? [order, reserve] : [reserve, order];
}

/** Botones Reservar y Ordenar; el primero va resaltado. `onImage` adapta el secundario a fondos oscuros o fotos. */
export function ActionButtons({ className, size = "sm", full, onImage }: { className?: string; size?: "sm" | "md" | "lg"; full?: boolean; onImage?: boolean }) {
  const actions = useMainActions();
  const sizeCls = size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : "";
  return (
    <div className={cx("flex items-center gap-2", className)}>
      {actions.map((a, i) => (
        <Link key={a.key} href={a.href} className={cx(i === 0 ? "btn-primary" : onImage ? "btn-on-image" : "btn-outline", sizeCls, full && "flex-1")}>
          <a.Icon className="h-4 w-4" />
          {a.label}
        </Link>
      ))}
    </div>
  );
}
