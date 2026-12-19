"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { cx } from "@/lib/format";
import { THEMES, type ThemeKey } from "@/lib/themes";
import { useSite } from "../SiteProvider";

/** Selector de tema de la guía de estilo: aplica data-theme solo al contenido de la guía. */
export function ThemePreview({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { site } = useSite();
  const [theme, setTheme] = useState<ThemeKey>(site.theme);

  return (
    <div data-theme={theme} className="bg-bg text-fg transition-colors duration-300">
      <div className="sticky top-16 z-30 border-b border-line bg-bg/95 backdrop-blur lg:top-20">
        <div className="container-x flex flex-wrap items-center gap-3 py-3">
          <span className="eyebrow">{t.styleGuide.theme}</span>
          <div role="radiogroup" aria-label={t.styleGuide.theme} className="flex flex-wrap gap-2">
            {THEMES.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={theme === k}
                onClick={() => setTheme(k)}
                className={cx("btn-sm", theme === k ? "btn-primary" : "btn-outline")}
              >
                {t.themes[k].name}
              </button>
            ))}
          </div>
          <p className="w-full text-sm text-muted lg:ml-auto lg:w-auto lg:max-w-md">{t.themes[theme].text}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
