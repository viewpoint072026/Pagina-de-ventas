"use client";

import Link from "next/link";
import { useId } from "react";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import type { PaymentOption } from "@/lib/events";
import { cx, formatCop } from "@/lib/format";

/** Campo con etiqueta, ayuda y error accesibles. */
export function FormField({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: (id: string, describedBy?: string) => React.ReactNode; className?: string }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children(id, describedBy)}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[12px] text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} className="error-text">{error}</p>}
    </div>
  );
}

/** Selector de medio de pago con los textos del idioma de la página. `cod` cambia el texto de «Pagar en el restaurante» (en pedidos es contra entrega). */
export function PaymentPicker({ options, value, onChange, legend, cod }: { options: PaymentOption[]; value: string | null; onChange: (m: PaymentOption["method"]) => void; legend: string; cod?: { label: string; description: string } }) {
  const { t } = useI18n();
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="space-y-2">
        {options.map((o) => {
          const text = o.method === "COD" && cod ? cod : t.payments[o.method];
          return (
            <label
              key={o.method}
              className={cx(
                "flex cursor-pointer items-start gap-3 rounded-btn border px-4 py-3 transition-colors",
                value === o.method ? "border-primary bg-primary/5" : "border-line bg-surface hover:border-fg/30",
                !o.available && "cursor-not-allowed opacity-50",
              )}
            >
              <input type="radio" name="method" value={o.method} disabled={!o.available} checked={value === o.method} onChange={() => onChange(o.method)} className="mt-1 h-4 w-4 accent-[var(--color-primary)]" />
              <span>
                <span className="block text-sm font-semibold">{text.label}</span>
                <span className="block text-[13px] text-muted">
                  {text.description}
                  {o.maxTotal ? ` · ${fill(t.events.form.maxVenue, { amount: formatCop(o.maxTotal) })}` : ""}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Casilla de aceptación de datos con enlace a la política. */
export function ConsentCheck({ checked, onChange, before, linkText, href }: { checked: boolean; onChange: (v: boolean) => void; before: string; linkText: string; href: string }) {
  return (
    <label className="flex items-start gap-3 text-[13px] leading-relaxed text-muted">
      <input type="checkbox" required checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
      <span>
        {before}{" "}
        <Link href={href} target="_blank" className="font-semibold text-fg underline underline-offset-2">{linkText}</Link>.
      </span>
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="rounded-btn border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{message}</p>;
}
