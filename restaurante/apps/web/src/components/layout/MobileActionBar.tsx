"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { cx } from "@/lib/format";
import { telHref } from "@/lib/site";
import { useSite } from "../SiteProvider";
import { PhoneIcon } from "../icons";
import { CartCount, useMainActions, useOrdering } from "./ActionButtons";

/** Barra fija en móviles con las acciones que más convierten: Reservar, Ordenar y Llamar. */
export function MobileActionBar() {
  const { t } = useI18n();
  const actions = useMainActions();
  const { site } = useSite();
  const ordering = useOrdering();

  return (
    <>
      {/* Reserva el espacio de la barra para que no tape el final de la página. */}
      <div className="h-[calc(4.5rem+env(safe-area-inset-bottom))] lg:hidden" aria-hidden="true" />
      {!ordering && <nav
        aria-label={t.a11y.quickActions}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center gap-2 max-[400px]:[--btn-tracking:0.04em]">
          {actions.map((a, i) => (
            <Link key={a.key} href={a.href} className={cx("btn-sm flex-1 max-[400px]:px-2", i === 0 ? "btn-primary" : "btn-outline")}>
              <a.Icon className="h-4 w-4" />
              {a.label}
              <CartCount n={a.count} />
            </Link>
          ))}
          <a href={telHref(site.phone)} className="btn-ghost btn-sm w-12 shrink-0 px-0" aria-label={`${t.actions.call} ${site.phone}`}>
            <PhoneIcon className="h-5 w-5" />
          </a>
        </div>
      </nav>}
    </>
  );
}
