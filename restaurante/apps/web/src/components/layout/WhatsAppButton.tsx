"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { whatsappHref } from "@/lib/site";
import { cx } from "@/lib/format";
import { useSite } from "../SiteProvider";
import { WhatsAppIcon } from "../icons";
import { useOrdering } from "./ActionButtons";

/** Botón flotante de WhatsApp con un mensaje inicial en el idioma de la página. En móvil queda sobre la barra de acciones. */
export function WhatsAppButton() {
  const { t } = useI18n();
  const { site } = useSite();
  const ordering = useOrdering();
  return (
    <aside aria-label="WhatsApp">
    <a
      href={whatsappHref(site.whatsapp, t.whatsapp.message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${t.whatsapp.label} (${t.a11y.externalLink})`}
      title={t.whatsapp.label}
      className={cx(
        "group fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-white shadow-lg shadow-black/20 transition-transform duration-300 hover:scale-105 lg:right-6 lg:bottom-6",
        // Al pedir en el celular taparía los botones de los platos; el pago tiene su propio botón de WhatsApp.
        ordering ? "hidden lg:flex" : "flex",
      )}
    >
      <WhatsAppIcon className="h-7 w-7" />
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full bg-carbon px-3 py-1.5 text-xs font-semibold text-crema opacity-0 shadow transition-opacity duration-200 group-hover:opacity-100 lg:block">
        {t.whatsapp.label}
      </span>
    </a>
    </aside>
  );
}
