"use client";

import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Loading, Panel, useAdminData, useToast } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Stars } from "@/components/content/Stars";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDay } from "@/lib/format";

type Status = "PENDING" | "APPROVED" | "REJECTED";
type Row = { id: string; authorName: string; rating: number; title: string | null; body: string; locale: string; source: "SITE" | "GOOGLE"; status: Status; featured: boolean; reply: string | null; isDemo: boolean; createdAt: string };
type Data = { items: Row[]; counts: Record<Status, number>; stats: { average: number; count: number } };

const TABS: { key: Status; label: string }[] = [
  { key: "PENDING", label: "Por moderar" },
  { key: "APPROVED", label: "Publicadas" },
  { key: "REJECTED", label: "Rechazadas" },
];

/** Moderación de reseñas: aprobar, rechazar, destacar en el inicio y responder públicamente. */
export default function AdminReviews() {
  const [tab, setTab] = useState<Status>("PENDING");
  const { data, error, reload } = useAdminData<Data>(`/admin/reviews?status=${tab}`);
  const toast = useToast();
  const [err, setErr] = useState<string | null>(null);

  async function update(id: string, body: Partial<Pick<Row, "status" | "featured" | "reply">>, msg: string) {
    setErr(null);
    try {
      await api(`/admin/reviews/${id}`, { method: "PATCH", json: body });
      toast.show(msg);
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  return (
    <>
      <AdminTitle
        title="Reseñas"
        subtitle={data ? `Promedio publicado: ${data.stats.average.toFixed(1).replace(".", ",")} de 5 en ${data.stats.count} reseñas. Las destacadas salen primero en el inicio.` : "Las reseñas del sitio llegan aquí antes de publicarse."}
      />
      <div role="tablist" aria-label="Estado" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cx("btn-sm", tab === t.key ? "btn-primary" : "btn-outline")}>
            {t.label} {data && <span className="opacity-70">({data.counts[t.key]})</span>}
          </button>
        ))}
      </div>
      <ErrorBox message={error ?? err} />
      {!data ? (
        <Loading />
      ) : data.items.length === 0 ? (
        <Panel><p className="text-sm text-muted">{tab === "PENDING" ? "No hay reseñas por moderar. ¡Al día!" : "No hay reseñas en este estado."}</p></Panel>
      ) : (
        <div className="space-y-4">
          {data.items.map((r) => (
            <ReviewRow key={r.id} r={r} onUpdate={update} onDelete={async () => { await api(`/admin/reviews/${r.id}`, { method: "DELETE" }); toast.show("Reseña eliminada"); reload(); }} />
          ))}
        </div>
      )}
      {toast.node}
    </>
  );
}

function ReviewRow({ r, onUpdate, onDelete }: { r: Row; onUpdate: (id: string, body: Partial<Pick<Row, "status" | "featured" | "reply">>, msg: string) => Promise<void>; onDelete: () => Promise<void> }) {
  const [reply, setReply] = useState(r.reply ?? "");
  const [replying, setReplying] = useState(false);
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={r.rating} label={`${r.rating} de 5`} />
        <span className="font-semibold">{r.authorName}</span>
        <span className="text-[13px] text-muted">{formatDay(r.createdAt, { day: "numeric", month: "short", year: "numeric" })}</span>
        {r.source === "GOOGLE" && <Badge>Google</Badge>}
        {r.locale === "en" && <Badge>Inglés</Badge>}
        {r.featured && <Badge tone="primary">Destacada</Badge>}
        {r.isDemo && <Badge tone="warn">Demo</Badge>}
      </div>
      {r.title && <p className="mt-3 font-semibold">{r.title}</p>}
      <p className="mt-1 text-[15px] leading-relaxed">{r.body}</p>
      {r.reply && !replying && (
        <p className="mt-3 rounded-btn border-l-2 border-primary bg-surface-2 px-3 py-2 text-sm"><span className="font-semibold">Tu respuesta: </span>{r.reply}</p>
      )}
      {replying && (
        <div className="mt-3">
          <label className="label" htmlFor={`reply-${r.id}`}>Respuesta pública</label>
          <textarea id={`reply-${r.id}`} className="field-area" maxLength={800} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Gracias por visitarnos…" />
          <div className="mt-2 flex gap-2">
            <button className="btn-primary btn-sm" onClick={async () => { await onUpdate(r.id, { reply }, reply.trim() ? "Respuesta guardada" : "Respuesta eliminada"); setReplying(false); }}>Guardar respuesta</button>
            <button className="btn-ghost btn-sm" onClick={() => { setReply(r.reply ?? ""); setReplying(false); }}>Cancelar</button>
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {r.status !== "APPROVED" && <button className="btn-primary btn-sm" onClick={() => onUpdate(r.id, { status: "APPROVED" }, "Reseña publicada")}>Aprobar y publicar</button>}
        {r.status === "APPROVED" && (
          <button className="btn-outline btn-sm" onClick={() => onUpdate(r.id, { featured: !r.featured }, r.featured ? "Ya no está destacada" : "Destacada en el inicio")}>
            {r.featured ? "Quitar de destacadas" : "Destacar en el inicio"}
          </button>
        )}
        {!replying && <button className="btn-outline btn-sm" onClick={() => setReplying(true)}>{r.reply ? "Editar respuesta" : "Responder"}</button>}
        {r.status !== "REJECTED" && <button className="btn-ghost btn-sm" onClick={() => onUpdate(r.id, { status: "REJECTED" }, "Reseña rechazada")}>Rechazar</button>}
        <ConfirmButton onConfirm={onDelete} className="ml-auto" />
      </div>
    </section>
  );
}
