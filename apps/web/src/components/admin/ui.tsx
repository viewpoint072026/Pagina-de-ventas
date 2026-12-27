"use client";

import Link from "next/link";
import * as React from "react";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";

export function AdminTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={cx("border border-line bg-white", className)}>
      {title && (
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em]">{title}</h2>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-xs">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="chip disabled:opacity-40">Anterior</button>
      <span className="px-2 text-mute">Página {page} de {pages}</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="chip disabled:opacity-40">Siguiente</button>
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto border border-line bg-white">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line bg-bone/60 text-left">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-mute">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-12 text-center text-sm text-mute">No hay resultados.</p>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="field h-10 max-w-xs" aria-label={placeholder} />;
}

export function LinkButton({ href, children, primary }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return <Link href={href} className={primary ? "btn-primary btn-sm h-10" : "btn-outline btn-sm h-10"}>{children}</Link>;
}

export const PAYMENT_STATUS: Record<string, string> = { PENDING: "Pendiente", APPROVED: "Aprobado", DECLINED: "Rechazado", VOIDED: "Anulado", ERROR: "Error", REFUNDED: "Reembolsado" };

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

/** Debounce simple para buscadores. */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="mb-4 border border-sale/30 bg-sale/5 px-4 py-3 text-sm text-sale">{message}</p>;
}

export function Loading() {
  return <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-12" />)}</div>;
}

export const ORDER_STATUS: Record<string, string> = {
  PENDING_PAYMENT: "Pendiente de pago", PAID: "Pagado", PROCESSING: "En preparación", SHIPPED: "Enviado", DELIVERED: "Entregado", CANCELLED: "Cancelado", REFUNDED: "Reembolsado",
};
export const PAYMENT_METHOD: Record<string, string> = { WOMPI: "Wompi", MERCADOPAGO: "Mercado Pago", PAYU: "PayU", COD: "Contra entrega" };
