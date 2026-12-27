"use client";

import { useState } from "react";
import { AdminTitle, ErrorBox, Loading, Pager, useAdminData } from "@/components/admin/ui";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDateTime } from "@/lib/format";
import type { Paged } from "@/lib/types";

type M = { id: string; name: string; email: string; phone: string | null; subject: string; message: string; orderNumber: string | null; handled: boolean; createdAt: string };

export default function MessagesPage() {
  const [page, setPage] = useState(1);
  const { data, error, setData } = useAdminData<Paged<M>>(`/admin/messages?page=${page}`);
  const { notify } = useToast();

  const toggle = async (m: M) => {
    try {
      await api(`/admin/messages/${m.id}`, { method: "PATCH", json: { handled: !m.handled } });
      if (data) setData({ ...data, items: data.items.map((x) => (x.id === m.id ? { ...x, handled: !m.handled } : x)) });
    } catch (e) {
      notify(errorMessage(e), { tone: "error" });
    }
  };

  return (
    <>
      <AdminTitle title="Mensajes" subtitle="Consultas enviadas desde el formulario de contacto." />
      <ErrorBox message={error} />
      {!data ? <Loading /> : (
        <>
          <ul className="space-y-3">
            {data.items.map((m) => (
              <li key={m.id} className={cx("border bg-white p-5", m.handled ? "border-line opacity-70" : "border-ink/30")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{m.subject}</p>
                    <p className="text-xs text-mute">
                      {m.name} · <a href={`mailto:${m.email}`} className="underline">{m.email}</a>{m.phone && ` · ${m.phone}`}{m.orderNumber && ` · Pedido ${m.orderNumber}`} · {formatDateTime(m.createdAt)}
                    </p>
                  </div>
                  <button onClick={() => toggle(m)} className={cx("chip", m.handled && "chip-on")}>{m.handled ? "Atendido" : "Marcar atendido"}</button>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm text-ink/80">{m.message}</p>
              </li>
            ))}
            {data.items.length === 0 && <li className="py-12 text-center text-sm text-mute">No hay mensajes.</li>}
          </ul>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}
