"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";

/** Casilla obligatoria de autorización de datos (Ley 1581 de 2012) con enlace a la política. */
export function PrivacyCheckbox({ checked, onChange, error }: { checked: boolean; onChange: (v: boolean) => void; error?: boolean }) {
  const { t, href } = useI18n();
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed">
        <input type="checkbox" required checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={error || undefined} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
        <span>
          {t.forms.privacyPrefix}{" "}
          <Link href={href("/legal/habeas-data")} target="_blank" className="link-underline font-semibold">
            {t.forms.privacyLink}
          </Link>
          .
        </span>
      </label>
      {error && <p className="error-text">{t.forms.privacyRequired}</p>}
    </div>
  );
}

/** Campo trampa: invisible para las personas, los bots lo llenan y la API descarta el envío. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        {t.forms.honeypot}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

export type SendState = "idle" | "sending" | "sent" | "error";
