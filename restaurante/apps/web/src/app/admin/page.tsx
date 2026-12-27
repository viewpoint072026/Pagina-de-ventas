"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Loading, Panel, useAdminData } from "@/components/admin/ui";
import { cx, formatCop, formatDay } from "@/lib/format";

type Summary = {
  date: string;
  reservations: {
    count: number;
    covers: number;
    waitlist: number;
    upcoming: { id: string; code: string; time: string; partySize: number; name: string; status: string; occasion: string | null; location: string; area: string | null }[];
  };
  orders: {
    count: number;
    byStatus: Record<string, number>;
    sales: number;
    tips: number;
    paidCount: number;
    averageTicket: number;
    active: { id: string; number: string; type: "DELIVERY" | "PICKUP"; status: string; total: number; name: string; time: string; location: string }[];
  };
  salesSeries: { date: string; revenue: number; orders: number }[];
  pending: { reviews: number; messages: number; privateEvents: number };
  events: { id: string; title: string; startsAt: string; capacity: number | null; seatsTaken: number }[];
  soldOut: { id: string; name: string }[];
  catalog: { dishes: number; categories: number; locations: number };
};

const ORDER_STATUS: Record<string, { label: string; tone: "neutral" | "ok" | "warn" | "danger" | "primary" }> = {
  PENDING_PAYMENT: { label: "Pendiente de pago", tone: "neutral" },
  RECEIVED: { label: "Recibido", tone: "primary" },
  PREPARING: { label: "En preparación", tone: "warn" },
  READY: { label: "Listo", tone: "ok" },
  OUT_FOR_DELIVERY: { label: "En camino", tone: "ok" },
  DELIVERED: { label: "Entregado", tone: "neutral" },
  CANCELLED: { label: "Cancelado", tone: "danger" },
  REFUNDED: { label: "Reembolsado", tone: "danger" },
};
const RES_STATUS: Record<string, string> = { PENDING: "Por confirmar", CONFIRMED: "Confirmada" };

export default function AdminSummary() {
  const { data: s, error } = useAdminData<Summary>("/admin/summary");

  return (
    <>
      <AdminTitle
        title="Resumen del día"
        subtitle={s ? `${formatDay(s.date, { weekday: "long", day: "numeric", month: "long" })} · hora de Bogotá. Ventas: pedidos pagados o contra entrega en curso, sin cancelados.` : undefined}
      />
      <ErrorBox message={error} />
      {!s ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Reservas de hoy" value={String(s.reservations.count)} hint={`${s.reservations.covers} personas · ${s.reservations.waitlist} en espera`} />
            <Kpi label="Pedidos de hoy" value={String(s.orders.count)} hint={`${s.orders.active.length} en curso ahora`} />
            <Kpi label="Ventas de hoy" value={formatCop(s.orders.sales)} hint={`Propinas: ${formatCop(s.orders.tips)}`} />
            <Kpi label="Ticket promedio" value={formatCop(s.orders.averageTicket)} hint={`${s.orders.paidCount} pedidos con venta`} />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Pending n={s.pending.reviews} text="reseñas por moderar" task={7} />
            <Pending n={s.pending.messages} text="mensajes sin responder" task={7} />
            <Pending n={s.pending.privateEvents} text="solicitudes de eventos privados" task={6} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Próximas reservas" description="Las que siguen hoy, por hora de llegada." actions={<Link href="/admin/reservas" className="text-[13px] font-semibold text-primary hover:underline">Ver agenda</Link>}>
              {s.reservations.upcoming.length === 0 ? (
                <p className="text-sm text-muted">No hay más reservas por hoy.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {s.reservations.upcoming.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="w-12 font-semibold tabular-nums">{r.time}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.name}</span>
                        <span className="block truncate text-[12px] text-muted">
                          {r.partySize} personas · {r.area ?? "Sin zona"}{r.occasion ? ` · ${r.occasion}` : ""}
                        </span>
                      </span>
                      <Badge tone={r.status === "PENDING" ? "warn" : "ok"}>{RES_STATUS[r.status] ?? r.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Pedidos en curso" description="Recibidos, en preparación, listos o en camino." actions={<Link href="/admin/pedidos" className="text-[13px] font-semibold text-primary hover:underline">Ver tablero</Link>}>
              {s.orders.active.length === 0 ? (
                <p className="text-sm text-muted">No hay pedidos en curso.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {s.orders.active.map((o) => (
                    <li key={o.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="w-12 font-semibold tabular-nums">{o.time}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{o.number} · {o.name}</span>
                        <span className="block text-[12px] text-muted">{o.type === "DELIVERY" ? "Domicilio" : "Para recoger"} · {formatCop(o.total)}</span>
                      </span>
                      <Badge tone={ORDER_STATUS[o.status]?.tone}>{ORDER_STATUS[o.status]?.label ?? o.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <Panel title="Ventas de los últimos 7 días (COP)">
            <SalesChart series={s.salesSeries} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="Próximos eventos">
              {s.events.length === 0 ? (
                <p className="text-sm text-muted">No hay eventos publicados.</p>
              ) : (
                <ul className="space-y-3 text-sm">
                  {s.events.map((e) => (
                    <li key={e.id}>
                      <p className="font-medium">{e.title}</p>
                      <p className="text-[12px] text-muted">
                        {formatDay(e.startsAt, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })} ·{" "}
                        {e.capacity ? `${e.seatsTaken} de ${e.capacity} cupos` : "Entrada libre"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="Agotado hoy">
              {s.soldOut.length === 0 ? (
                <p className="text-sm text-muted">Toda la carta está disponible.</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {s.soldOut.map((d) => <li key={d.id}><Badge tone="danger">{d.name}</Badge></li>)}
                </ul>
              )}
              <p className="mt-3 text-[12px] text-muted">Se marca desde el menú (tarea 3).</p>
            </Panel>
            <Panel title="El restaurante">
              <dl className="space-y-2 text-sm">
                <Row k="Platos activos" v={s.catalog.dishes} />
                <Row k="Categorías del menú" v={s.catalog.categories} />
                <Row k="Sedes activas" v={s.catalog.locations} />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/admin/configuracion" className="btn-outline btn-sm">Configuración</Link>
                <Link href="/admin/sedes" className="btn-ghost btn-sm">Sedes y horarios</Link>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

function Row({ k, v }: { k: string; v: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{k}</dt>
      <dd className="font-semibold tabular-nums">{v}</dd>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="card p-5">
      <p className="text-[12px] font-semibold text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-[12px] text-muted">{hint}</p>
    </div>
  );
}

function Pending({ n, text, task }: { n: number; text: string; task: number }) {
  return (
    <div className={cx("card flex items-center gap-3 px-4 py-3 text-sm", n === 0 && "text-muted")} title={`Se gestionan en la tarea ${task}`}>
      <span className="text-xl font-semibold tabular-nums text-fg">{n}</span> {text}
    </div>
  );
}

/** Barras finas de un solo color (una serie: sin leyenda), cuadrícula discreta y tooltip por barra. */
function SalesChart({ series }: { series: Summary["salesSeries"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((d) => d.revenue));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  if (series.every((d) => d.revenue === 0)) return <p className="flex h-40 items-center justify-center text-sm text-muted">Aún no hay ventas en estos días.</p>;
  const h = hover !== null ? series[hover] : null;

  return (
    <div>
      <div className="relative h-56 pl-14">
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-14 border-t border-line/70" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="absolute -top-2 -left-14 w-12 text-right text-[11px] text-muted tabular-nums">{compact(t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 left-14 flex items-end" onMouseLeave={() => setHover(null)}>
          {series.map((d, i) => (
            <button
              key={d.date}
              type="button"
              className="relative flex h-full flex-1 items-end justify-center focus:outline-none"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${formatDay(d.date)}: ${formatCop(d.revenue)}, ${d.orders} pedidos`}
            >
              <span
                className={cx("block w-[40%] max-w-8 rounded-t-[4px] transition-colors", hover === i ? "bg-primary-hover" : "bg-primary")}
                style={{ height: d.revenue ? `${Math.max(1, (d.revenue / top) * 100)}%` : 0 }}
              />
            </button>
          ))}
        </div>
        {h && hover !== null && (
          <div
            className={cx(
              "pointer-events-none absolute top-0 z-10 rounded-btn border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-lg",
              // En los extremos el tooltip se alinea hacia adentro para no salirse del panel.
              hover === 0 ? "" : hover === series.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
            )}
            style={{ left: `calc(3.5rem + (100% - 3.5rem) * ${(hover + (hover === 0 ? 0 : hover === series.length - 1 ? 1 : 0.5)) / series.length})` }}
          >
            <p className="text-muted">{formatDay(h.date)}</p>
            <p className="font-semibold tabular-nums">{formatCop(h.revenue)}</p>
            <p className="text-muted">{h.orders} {h.orders === 1 ? "pedido" : "pedidos"}</p>
          </div>
        )}
      </div>
      <div className="mt-2 flex pl-14 text-[11px] text-muted">
        {series.map((d) => <span key={d.date} className="flex-1 text-center">{formatDay(d.date, { weekday: "short", day: "numeric" })}</span>)}
      </div>
      <table className="sr-only">
        <caption>Ventas por día</caption>
        <thead><tr><th>Día</th><th>Ventas</th><th>Pedidos</th></tr></thead>
        <tbody>{series.map((d) => <tr key={d.date}><td>{formatDay(d.date)}</td><td>{formatCop(d.revenue)}</td><td>{d.orders}</td></tr>)}</tbody>
      </table>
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
