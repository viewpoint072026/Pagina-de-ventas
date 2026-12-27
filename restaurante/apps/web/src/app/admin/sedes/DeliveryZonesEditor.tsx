"use client";

import { useState } from "react";
import { Badge, Panel } from "@/components/admin/ui";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatCop } from "@/lib/format";

export type DeliveryZone = { id: string; name: string; neighborhoods: string[]; fee: number; minOrder: number; freeFrom: number | null; etaMinutes: number; active: boolean };
type Draft = { name: string; neighborhoods: string; fee: string; minOrder: string; freeFrom: string; etaMinutes: string; active: boolean };

const EMPTY: Draft = { name: "", neighborhoods: "", fee: "7000", minOrder: "30000", freeFrom: "", etaMinutes: "45", active: true };
const toDraft = (z: DeliveryZone): Draft => ({ name: z.name, neighborhoods: z.neighborhoods.join(", "), fee: String(z.fee), minOrder: String(z.minOrder), freeFrom: z.freeFrom === null ? "" : String(z.freeFrom), etaMinutes: String(z.etaMinutes), active: z.active });

/** Zonas de domicilio de la sede: barrios, costo, pedido mínimo, valor desde el que es gratis y tiempo de entrega. */
export function DeliveryZonesEditor({ locationId, zones, onChange, notify }: { locationId: string; zones: DeliveryZone[]; onChange: (z: DeliveryZone[]) => void; notify: (msg: string) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const open = (id: string, d: Draft) => {
    setEditing(id);
    setDraft(d);
    setErr(null);
  };
  const save = async () => {
    setBusy(true);
    setErr(null);
    const json = {
      name: draft.name,
      neighborhoods: draft.neighborhoods.split(/[,\n]/).map((n) => n.trim()).filter(Boolean),
      fee: Number(draft.fee),
      minOrder: Number(draft.minOrder),
      freeFrom: draft.freeFrom,
      etaMinutes: Number(draft.etaMinutes),
      active: draft.active,
    };
    try {
      if (editing === "new") {
        onChange([...zones, await api<DeliveryZone>(`/admin/locations/${locationId}/delivery-zones`, { method: "POST", json })]);
        notify("Zona de domicilio creada");
      } else {
        const z = await api<DeliveryZone>(`/admin/delivery-zones/${editing}`, { method: "PUT", json });
        onChange(zones.map((x) => (x.id === z.id ? z : x)));
        notify("Zona de domicilio guardada");
      }
      setEditing(null);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (z: DeliveryZone) => {
    setErr(null);
    try {
      await api(`/admin/delivery-zones/${z.id}`, { method: "DELETE" });
      onChange(zones.filter((x) => x.id !== z.id));
      notify("Zona de domicilio borrada");
    } catch (e) {
      setErr(errorMessage(e));
    }
  };

  const number = (k: "fee" | "minOrder" | "freeFrom" | "etaMinutes", label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="text-[13px]"><span className="label">{label}</span><input type="number" className="field h-10" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} {...props} /></label>
  );
  const form = (
    <form
      className="grid gap-3 rounded-card border border-line bg-surface-2/50 p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="text-[13px] sm:col-span-2"><span className="label">Nombre</span><input required minLength={2} className="field h-10" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
      <label className="text-[13px] sm:col-span-2"><span className="label">Barrios, separados por comas</span><textarea required className="field-area min-h-20" value={draft.neighborhoods} onChange={(e) => setDraft({ ...draft, neighborhoods: e.target.value })} /></label>
      {number("fee", "Costo del domicilio", { required: true, min: 0, max: 200_000 })}
      {number("minOrder", "Pedido mínimo", { required: true, min: 0 })}
      {number("freeFrom", "Gratis desde (opcional)", { min: 0 })}
      {number("etaMinutes", "Minutos de entrega", { required: true, min: 10, max: 240 })}
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="accent-[var(--color-primary)]" /> Recibe domicilios</label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancelar</button>
        <button disabled={busy} className="btn-primary btn-sm">{busy ? "Guardando…" : "Guardar"}</button>
      </div>
    </form>
  );

  return (
    <Panel
      title="Zonas de domicilio"
      description="Barrios a los que llega esta sede, con su costo, pedido mínimo y tiempo."
      actions={editing !== "new" && <button className="btn-outline btn-sm" onClick={() => open("new", EMPTY)}><PlusIcon className="h-4 w-4" /> Zona</button>}
    >
      {err && <p role="alert" className="error-text mb-3">{err}</p>}
      {editing === "new" && <div className="mb-3">{form}</div>}
      {zones.length === 0 && editing !== "new" ? (
        <p className="text-sm text-muted">Sin zonas: esta sede solo recibe pedidos para recoger.</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {zones.map((z) => (
            <li key={z.id} className="py-2">
              {editing === z.id ? form : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{z.name}</span><span className="tabular-nums">{formatCop(z.fee)}</span>{!z.active && <Badge>Inactiva</Badge>}</p>
                    <p className="text-[12px] text-muted">Mínimo {formatCop(z.minOrder)}{z.freeFrom ? ` · gratis desde ${formatCop(z.freeFrom)}` : ""} · {z.etaMinutes} min · {z.neighborhoods.join(", ")}</p>
                  </div>
                  <span className="flex shrink-0">
                    <button className="btn-ghost btn-sm" onClick={() => open(z.id, toDraft(z))}>Editar</button>
                    <button className="btn-ghost btn-sm px-2 text-danger" aria-label={`Borrar ${z.name}`} onClick={() => void remove(z)}><TrashIcon className="h-4 w-4" /></button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
