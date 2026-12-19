"use client";

import * as React from "react";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";

export function AdminTitle({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="h-display text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className, actions, description }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode; description?: string }) {
  return (
    <section className={cx("card", className)}>
      {title && (
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="mb-4 rounded-btn border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{message}</p>;
}

export function Loading() {
  return <div className="space-y-3" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14" />)}</div>;
}

/** Aviso breve tras guardar (se anuncia a lectores de pantalla). */
export function useToast() {
  const [msg, setMsg] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  const node = (
    <div role="status" aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[80]">
      {msg && <p className="rounded-btn bg-inverse px-4 py-3 text-sm text-on-inverse shadow-lg">{msg}</p>}
    </div>
  );
  return { show: setMsg, node };
}

/** Carga datos del panel y permite recargarlos tras una acción. */
export function useAdminData<T>(path: string | null) {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    if (!path) return;
    let alive = true;
    setError(null);
    api<T>(path)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [path, tick]);
  return { data, error, reload: () => setTick((t) => t + 1), setData };
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  const id = React.useId();
  const child = React.isValidElement<{ id?: string; "aria-describedby"?: string }>(children)
    ? React.cloneElement(children, { id, "aria-describedby": hint ? `${id}-hint` : undefined })
    : children;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {child}
      {hint && <p id={`${id}-hint`} className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-btn border border-line bg-surface px-4 py-3 hover:border-fg/30">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="block text-[13px] text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "ok" | "warn" | "danger" | "primary" }) {
  const tones = {
    neutral: "bg-surface-2 text-fg",
    ok: "bg-ok/12 text-ok",
    warn: "bg-oro/20 text-fg",
    danger: "bg-danger/10 text-danger",
    primary: "bg-primary/12 text-primary",
  };
  return <span className={cx("tag", tones[tone])}>{children}</span>;
}

export const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
