"use client";

import { useEffect, useState } from "react";
import { AdminTitle, Badge, ErrorBox, Loading, useAdminData, useToast } from "@/components/admin/ui";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop, formatDay } from "@/lib/format";

type Status = "NEW" | "CONTACTED" | "CONFIRMED" | "DECLINED";
type Request = {
  id: string; name: string; email: string; phone: string; company: string | null; eventType: string; date: string; guests: number; budget: number | null;
  message: string | null; status: Status; notes: string | null; locale: string; createdAt: string; location: { name: string } | null;
};
const STATUS: Record<Status, { label: string; tone: "primary" | "warn" | "ok" | "neutral" }> = {
  NEW: { label: "Nueva", tone: "primary" },
  CONTACTED: { label: "Contactada", tone: "warn" },
  CONFIRMED: { label: "Confirmada", tone: "ok" },
  DECLINED: { label: "Descartada", tone: "neutral" },
};
const waNumber = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.length === 10 ? `57${d}` : d;
};

export default function AdminPrivateEvents() {
  const [status, setStatus] = useState<Status | "">("");
  const { data, error, reload } = useAdminData<{ items: Request[]; counts: Partial<Record<Status, number>> }>(`/admin/private-events${status ? `?status=${status}` : ""}`);
  const toast = useToast();
  const total = data ? Object.values(data.counts).reduce((n, c) => n + (c ?? 0), 0) : 0;

  return (
    <>
      <AdminTitle title="Eventos privados" subtitle="Solicitudes de cotización del sitio (cumpleaños, empresas, aniversarios…). Cada solicitud también llega al correo del restaurante." />
      <div className="mb-5 flex flex-wrap gap-2">
        {(["", "NEW", "CONTACTED", "CONFIRMED", "DECLINED"] as const).map((s) => (
          <button key={s || "all"} onClick={() => setStatus(s)} className={cx("btn btn-sm border", status === s ? "border-fg bg-fg text-bg" : "border-line bg-surface hover:border-fg/40")}>
            {s ? STATUS[s].label : "Todas"} <span className="opacity-60">{s ? data?.counts[s] ?? 0 : total}</span>
          </button>
        ))}
      </div>
      <ErrorBox message={error} />
      {!data ? (
        !error && <Loading />
      ) : data.items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">No hay solicitudes {status ? `en «${STATUS[status].label}»` : "todavía"}. Llegan desde /eventos-privados.</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.items.map((r) => <RequestCard key={r.id} r={r} onSaved={(msg) => { toast.show(msg); reload(); }} />)}
        </div>
      )}
      {toast.node}
    </>
  );
}

function RequestCard({ r, onSaved }: { r: Request; onSaved: (msg: string) => void }) {
  const [notes, setNotes] = useState(r.notes ?? "");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setNotes(r.notes ?? ""), [r.notes]);
  async function save(patch: { status?: Status; notes?: string }) {
    setErr(null);
    try {
      await api(`/admin/private-events/${r.id}`, { method: "PATCH", json: patch });
      onSaved(patch.status ? `Solicitud marcada como «${STATUS[patch.status].label}»` : "Notas guardadas");
    } catch (e) {
      setErr(errorMessage(e));
    }
  }
  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">{r.eventType} · {r.guests} invitados</p>
          <p className="text-sm text-muted first-letter:uppercase">{formatDay(r.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}{r.location ? ` · ${r.location.name}` : ""}</p>
        </div>
        <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
        <dt className="text-muted">Nombre</dt><dd>{r.name}{r.company ? ` (${r.company})` : ""}</dd>
        <dt className="text-muted">Presupuesto</dt><dd>{r.budget ? formatCop(r.budget) : "—"}</dd>
        <dt className="text-muted">Recibida</dt><dd>{formatDay(r.createdAt)}{r.locale === "en" ? " · en inglés" : ""}</dd>
      </dl>
      {r.message && <p className="mt-3 rounded-btn bg-surface-2/70 px-3 py-2 text-[13px] leading-relaxed">{r.message}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={`https://wa.me/${waNumber(r.phone)}`} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm h-9"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
        <a href={`tel:${r.phone}`} className="btn-ghost btn-sm h-9"><PhoneIcon className="h-4 w-4" /> {r.phone}</a>
        <a href={`mailto:${r.email}`} className="btn-ghost btn-sm h-9"><MailIcon className="h-4 w-4" /> Correo</a>
      </div>
      <label className="label mt-4" htmlFor={`n-${r.id}`}>Notas internas</label>
      <textarea id={`n-${r.id}`} className="field-area min-h-16 text-[13px]" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (r.notes ?? "") && save({ notes })} placeholder="Propuesta enviada, menú elegido, anticipo…" />
      {err && <p className="error-text">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        {(["CONTACTED", "CONFIRMED", "DECLINED"] as const).filter((s) => s !== r.status).map((s) => (
          <button key={s} onClick={() => save({ status: s })} className="btn-ghost btn-sm h-8 border border-line">Marcar «{STATUS[s].label}»</button>
        ))}
      </div>
    </article>
  );
}
