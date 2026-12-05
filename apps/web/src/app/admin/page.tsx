"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, ErrorBox, Loading, Panel, useAdminData } from "@/components/admin/ui";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { cx, formatCop, formatDate } from "@/lib/format";

type Stats = {
  days: number;
  revenue: number;
  orders: number;
  averageTicket: number;
  discounts: number;
  allTimeRevenue: number;
  allTimeOrders: number;
  newCustomers: number;
  lowStockVariants: number;
  ordersToFulfill: number;
  unreadMessages: number;
  byStatus: { status: string; label: string; count: number }[];
  topProducts: { productId: string; name: string; units: number; revenue: number }[];
  series: { date: string; revenue: number; orders: number }[];
  payments: { method: string; label: string; configured: boolean }[];
};

const RANGES = [7, 30, 90];

export default function AdminDashboard() {
  const [days, setDays] = useState(30);
  const { data: s, error } = useAdminData<Stats>(`/admin/stats?days=${days}`);

  return (
    <>
      <AdminTitle
        title="Resumen"
        subtitle="Ventas confirmadas (pagadas o en curso), sin contar pedidos pendientes de pago ni cancelados."
        actions={
          <div className="flex border border-line bg-white" role="group" aria-label="Periodo">
            {RANGES.map((d) => (
              <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={cx("px-4 py-2 text-xs font-medium", days === d ? "bg-ink text-paper" : "text-mute hover:text-ink")}>
                {d} días
              </button>
            ))}
          </div>
        }
      />
      <ErrorBox message={error} />
      {!s ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
            <Kpi label="Ventas" value={formatCop(s.revenue)} hint={`${s.orders} pedidos`} />
            <Kpi label="Ticket promedio" value={formatCop(s.averageTicket)} hint={`Descuentos: ${formatCop(s.discounts)}`} />
            <Kpi label="Clientes nuevos" value={String(s.newCustomers)} hint={`Últimos ${s.days} días`} />
            <Kpi label="Ventas históricas" value={formatCop(s.allTimeRevenue)} hint={`${s.allTimeOrders} pedidos`} />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Alert href="/admin/pedidos?estado=PAID" n={s.ordersToFulfill} text="pedidos por preparar o despachar" />
            <Alert href="/admin/inventario?bajo=1" n={s.lowStockVariants} text="variantes con 3 unidades o menos" />
            <Alert href="/admin/mensajes" n={s.unreadMessages} text="mensajes sin responder" />
          </div>

          <Panel title={`Ventas por día (COP) · últimos ${s.days} días`}>
            <RevenueChart series={s.series} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Panel title="Productos más vendidos">
              {s.topProducts.length === 0 ? (
                <p className="text-sm text-mute">Aún no hay ventas en este periodo.</p>
              ) : (
                <ol className="divide-y divide-line text-sm">
                  {s.topProducts.map((p, i) => (
                    <li key={p.productId} className="flex items-center gap-3 py-2.5">
                      <span className="w-5 text-xs text-mute tabular-nums">{i + 1}</span>
                      <Link href={`/admin/productos/${p.productId}`} className="flex-1 truncate hover:underline">{p.name}</Link>
                      <span className="text-xs text-mute tabular-nums">{p.units} u.</span>
                      <span className="w-28 text-right font-medium tabular-nums">{formatCop(p.revenue)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
            <div className="space-y-6">
              <Panel title="Pedidos por estado">
                {s.byStatus.length === 0 ? (
                  <p className="text-sm text-mute">Sin pedidos en este periodo.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {s.byStatus.map((b) => (
                      <li key={b.status} className="flex justify-between">
                        <Link href={`/admin/pedidos?estado=${b.status}`} className="hover:underline">{b.label}</Link>
                        <span className="tabular-nums">{b.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Pasarelas de pago">
                <ul className="space-y-2 text-sm">
                  {s.payments.map((p) => (
                    <li key={p.method} className="flex items-center justify-between">
                      <span>{p.label}</span>
                      <span className={cx("flex items-center gap-1 text-xs", p.configured ? "text-ok" : "text-mute")}>
                        {p.configured ? <CheckIcon className="h-3.5 w-3.5" /> : <CloseIcon className="h-3.5 w-3.5" />}
                        {p.configured ? "Configurada" : "Sin credenciales"}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-mute">Las credenciales se configuran con variables de entorno en el servidor de la API (ver README).</p>
              </Panel>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="bg-white p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mute">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-mute">{hint}</p>
    </div>
  );
}

function Alert({ href, n, text }: { href: string; n: number; text: string }) {
  return (
    <Link href={href} className={cx("flex items-center gap-3 border bg-white px-4 py-3 text-sm transition-colors hover:border-ink", n > 0 ? "border-ink/40" : "border-line text-mute")}>
      <span className="text-xl font-semibold tabular-nums text-ink">{n}</span> {text}
    </Link>
  );
}

/** Barras finas con extremo redondeado, cuadrícula discreta y tooltip por barra. */
function RevenueChart({ series }: { series: Stats["series"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((d) => d.revenue));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const W = 100 / series.length;
  const h = hover !== null ? series[hover] : null;
  const labelEvery = Math.ceil(series.length / 8);
  if (series.every((d) => d.revenue === 0)) {
    return <p className="flex h-40 items-center justify-center text-sm text-mute">Aún no hay ventas confirmadas en este periodo.</p>;
  }

  return (
    <div>
      <div className="relative h-64 pl-14">
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-14 border-t border-line/70" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="absolute -top-2 -left-14 w-12 text-right text-[10px] text-mute tabular-nums">{compact(t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 left-14 flex items-end" onMouseLeave={() => setHover(null)}>
          {series.map((d, i) => (
            <button
              key={d.date}
              type="button"
              className="group relative flex h-full items-end justify-center focus:outline-none"
              style={{ width: `${W}%` }}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              aria-label={`${formatDate(d.date + "T12:00:00")}: ${formatCop(d.revenue)}, ${d.orders} pedidos`}
            >
              <span
                className={cx("block w-[60%] max-w-4 rounded-t-[4px] transition-colors", hover === i ? "bg-ink" : "bg-ink/80")}
                style={{ height: d.revenue ? `${Math.max(1, (d.revenue / top) * 100)}%` : 0 }}
              />
            </button>
          ))}
        </div>
        {h && hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 border border-line bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `calc(3.5rem + (100% - 3.5rem) * ${(hover + 0.5) / series.length})` }}
          >
            <p className="text-mute">{formatDate(h.date + "T12:00:00")}</p>
            <p className="font-semibold tabular-nums">{formatCop(h.revenue)}</p>
            <p className="text-mute">{h.orders} {h.orders === 1 ? "pedido" : "pedidos"}</p>
          </div>
        )}
      </div>
      <div className="mt-2 flex pl-14 text-[10px] text-mute">
        {series.map((d, i) => (
          <span key={d.date} className="text-center" style={{ width: `${W}%` }}>
            {i % labelEvery === 0 ? d.date.slice(8, 10) + "/" + d.date.slice(5, 7) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function niceStep(max: number) {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

function compact(n: number) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)} M`;
  if (n >= 1000) return `${Math.round(n / 1000)} mil`;
  return String(n);
}
