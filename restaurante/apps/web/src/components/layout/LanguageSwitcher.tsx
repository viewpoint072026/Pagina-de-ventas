"use client";

import { usePathname } from "next/navigation";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";
import { switchLocale } from "@/i18n/routes";
import { cx } from "@/lib/format";

/**
 * Botón ES/EN: abre la misma página en el otro idioma (conserva consulta y ancla)
 * y guarda la elección en una cookie para las próximas visitas.
 */
export function LanguageSwitcher({ className, onInverse }: { className?: string; onInverse?: boolean }) {
  const { lang, t } = useI18n();
  const pathname = usePathname() ?? "/";
  const other: Locale = lang === "es" ? "en" : "es";
  const href = switchLocale(pathname, other);

  function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
    const { pathname: p, search, hash } = window.location;
    window.location.assign(switchLocale(p + search, other) + hash);
  }

  return (
    <a
      href={href}
      hrefLang={other}
      onClick={onClick}
      title={t.language.switchTo}
      className={cx(
        "inline-flex h-9 items-center gap-1 rounded-btn border px-1 text-[11px] font-bold tracking-[0.12em] transition-colors",
        onInverse ? "border-on-inverse/30 hover:border-on-inverse/70" : "border-line hover:border-fg/60",
        className,
      )}
    >
      {(["es", "en"] as const).map((l) => (
        <span
          key={l}
          className={cx(
            "rounded-btn px-2 py-1 uppercase",
            l === lang ? (onInverse ? "bg-on-inverse text-inverse" : "bg-fg text-bg") : "opacity-70",
          )}
        >
          {l}
        </span>
      ))}
      <span className="sr-only">{t.language.switchTo}</span>
    </a>
  );
}
