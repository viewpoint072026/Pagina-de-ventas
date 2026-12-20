"use client";

import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Loading, Panel, useAdminData, useToast } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { MailIcon, PhoneIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDay } from "@/lib/format";

type Filter = "pending" | "handled" | "all";
type Message = { id: string; name: string; email: string; phone: string | null; subject: string; message: string; handled: boolean; createdAt: string };
type Subscriber = { id: string; email: string; locale: string; createdAt: string };

const TABS: { key: Filter; label: string }[] = [
  { key: "pending", label: "Por atender" },
  { key: "handled", label: "Atendidos" },
  { key: "all", label: "Todos" },
];

const when = (iso: string) => formatDay(iso, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Mensajes del formulario de contacto y suscriptores del boletín (exportables a CSV). */
export default function AdminMessages() {
  const [filter, setFilter] = useState<Filter>("pending");
  const msgs = useAdminData<{ items: Message[]; pending: number }>(`/admin/messages?filter=${filter}`);
  const subs = useAdminData<Subscriber[]>("/admin/newsletter");
  const toast = useToast();
  const [err, setErr] = useState<string | null>(null);

  async function act(fn: () => Promise<unknown>, msg: string) {
    setErr(null);
    try {
      await fn();
      toast.show(msg);
      msgs.reload();
      subs.reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  function exportCsv() {
    if (!subs.data) return;
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const csv = ["email,idioma,fecha", ...subs.data.map((s) => [s.email, s.locale, s.createdAt].map(cell).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `suscriptores-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <AdminTitle title="Mensajes y boletín" subtitle="Lo que llega por el formulario de contacto (también se avisa al correo del restaurante) y las personas suscritas al boletín." />
      <ErrorBox message={msgs.error ?? subs.error ?? err} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div>
          <div role="tablist" aria-label="Estado" className="mb-4 flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={filter === t.key} onClick={() => setFilter(t.key)} className={cx("btn-sm", filter === t.key ? "btn-primary" : "btn-outline")}>
                {t.label}
                {t.key === "pending" && msgs.data ? <span className="opacity-70"> ({msgs.data.pending})</span> : null}
              </button>
            ))}
          </div>
          {!msgs.data ? (
            <Loading />
          ) : msgs.data.items.length === 0 ? (
            <Panel><p className="text-sm text-muted">{filter === "pending" ? "No hay mensajes por atender." : "No hay mensajes."}</p></Panel>
          ) : (
            <div className="space-y-4">
              {msgs.data.items.map((m) => (
                <section key={m.id} className={cx("card p-5", m.handled && "opacity-75")}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold">{m.name}</span>
                    <Badge tone="primary">{m.subject}</Badge>
                    {m.handled && <Badge tone="ok">Atendido</Badge>}
                    <span className="ml-auto text-[13px] text-muted">{when(m.createdAt)}</span>
                  </div>
                  <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line">{m.message}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                    <a className="btn-outline btn-sm" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}><MailIcon className="h-4 w-4" /> {m.email}</a>
                    {m.phone && <a className="btn-outline btn-sm" href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}><PhoneIcon className="h-4 w-4" /> {m.phone}</a>}
                    <button className="btn-primary btn-sm" onClick={() => act(() => api(`/admin/messages/${m.id}`, { method: "PATCH", json: { handled: !m.handled } }), m.handled ? "Marcado por atender" : "Marcado como atendido")}>
                      {m.handled ? "Marcar por atender" : "Marcar atendido"}
                    </button>
                    <ConfirmButton className="ml-auto" onConfirm={() => act(() => api(`/admin/messages/${m.id}`, { method: "DELETE" }), "Mensaje eliminado")} />
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        <Panel
          title={`Boletín${subs.data ? ` · ${subs.data.length}` : ""}`}
          description="Correos que aceptaron recibir novedades. Exporta el CSV para tu herramienta de correo (Mailchimp, Brevo…)."
          actions={<button className="btn-outline btn-sm" disabled={!subs.data?.length} onClick={exportCsv}>Exportar CSV</button>}
          className="self-start"
        >
          {!subs.data ? (
            <Loading />
          ) : subs.data.length === 0 ? (
            <p className="text-sm text-muted">Aún no hay suscriptores.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {subs.data.map((s) => (
                <li key={s.id} className="flex items-center gap-2 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 truncate">{s.email}</span>
                  <span className="text-[12px] text-muted uppercase">{s.locale}</span>
                  <ConfirmButton label="Quitar" confirmLabel="Sí" onConfirm={() => act(() => api(`/admin/newsletter/${s.id}`, { method: "DELETE" }), "Suscriptor eliminado")} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      {toast.node}
    </>
  );
}
