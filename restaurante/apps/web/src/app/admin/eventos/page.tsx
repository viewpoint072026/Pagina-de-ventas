"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Loading, useAdminData } from "@/components/admin/ui";
import { PlusIcon } from "@/components/icons";
import { cx, formatCop } from "@/lib/format";
import { fmtDateTime, STATUS_LABEL, STATUS_TONE, type AdminEvent } from "./shared";

type Row = AdminEvent & { stats: { registrations: number; seats: number; pendingSeats: number; collected: number; toCollect: number } };
const TABS = [
  ["upcoming", "Próximos"],
  ["past", "Pasados"],
  ["all", "Todos"],
] as const;

export default function AdminEvents() {
  const [when, setWhen] = useState<(typeof TABS)[number][0]>("upcoming");
  const { data, error } = useAdminData<Row[]>(`/admin/events?when=${when}`);

  return (
    <>
      <AdminTitle
        title="Eventos"
        subtitle="Agenda pública, cupos e inscripciones. Los eventos con valor se pagan en línea o en el restaurante; los gratis solo piden inscripción."
        actions={
          <>
            <Link href="/admin/eventos-privados" className="btn-outline btn-sm">Eventos privados</Link>
            <Link href="/admin/eventos/nuevo" className="btn-primary btn-sm"><PlusIcon className="h-4 w-4" /> Nuevo evento</Link>
          </>
        }
      />
      <div role="tablist" className="mb-5 flex gap-1 border-b border-line">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={when === k} onClick={() => setWhen(k)} className={cx("-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold", when === k ? "border-primary text-fg" : "border-transparent text-muted hover:text-fg")}>
            {label}
          </button>
        ))}
      </div>
      <ErrorBox message={error} />
      {!data ? (
        !error && <Loading />
      ) : data.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">No hay eventos {when === "upcoming" ? "próximos" : when === "past" ? "pasados" : ""}. Crea el primero con «Nuevo evento».</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-[12px] text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Evento</th>
                <th className="px-3 py-3 font-semibold">Fecha</th>
                <th className="px-3 py-3 font-semibold">Valor</th>
                <th className="px-3 py-3 font-semibold">Cupos</th>
                <th className="px-3 py-3 font-semibold">Recaudado</th>
                <th className="px-5 py-3 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e) => {
                const pct = e.capacity ? Math.min(100, Math.round((e.stats.seats / e.capacity) * 100)) : null;
                return (
                  <tr key={e.id} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                    <td className="px-5 py-3.5">
                      <Link href={`/admin/eventos/${e.id}`} className="font-semibold hover:underline">{e.title}</Link>
                      <p className="text-[12px] text-muted">{e.location?.name ?? "Sin sede"}{e.isDemo ? " · demo" : ""}</p>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">{fmtDateTime(e.startsAt)}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap">{e.price ? formatCop(e.price) : "Gratis"}</td>
                    <td className="px-3 py-3.5">
                      <p className="tabular-nums">{e.stats.seats}{e.capacity ? ` / ${e.capacity}` : ""}{e.stats.pendingSeats ? <span className="text-muted"> (+{e.stats.pendingSeats} pagando)</span> : null}</p>
                      {pct != null && <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap tabular-nums">
                      {formatCop(e.stats.collected)}
                      {e.stats.toCollect > 0 && <p className="text-[12px] text-muted">+{formatCop(e.stats.toCollect)} por cobrar</p>}
                    </td>
                    <td className="px-5 py-3.5"><Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
