"use client";

import { useState } from "react";
import { Badge, Panel } from "@/components/admin/ui";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { slugify } from "./shared";

export type Area = { id: string; slug?: string; name: string; nameEn?: string | null; capacity: number; maxPartySize: number; active: boolean; sortOrder?: number };
type Draft = { name: string; nameEn: string; slug: string; capacity: number; maxPartySize: number; active: boolean };

const toDraft = (a: Area): Draft => ({ name: a.name, nameEn: a.nameEn ?? "", slug: a.slug ?? slugify(a.name), capacity: a.capacity, maxPartySize: a.maxPartySize, active: a.active });
const EMPTY: Draft = { name: "", nameEn: "", slug: "", capacity: 20, maxPartySize: 6, active: true };

/** Zonas del salón (salón, terraza, barra) con su capacidad por franja y el grupo máximo: alimentan la disponibilidad de reservas. */
export function AreasEditor({ locationId, areas, onChange, notify }: { locationId: string; areas: Area[]; onChange: (a: Area[]) => void; notify: (msg: string) => void }) {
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
    try {
      const body = { ...draft, slug: draft.slug || slugify(draft.name), nameEn: draft.nameEn || null };
      if (editing === "new") {
        const a = await api<Area>(`/admin/locations/${locationId}/areas`, { method: "POST", json: body });
        onChange([...areas, a]);
        notify("Zona creada");
      } else {
        const a = await api<Area>(`/admin/areas/${editing}`, { method: "PATCH", json: body });
        onChange(areas.map((x) => (x.id === a.id ? a : x)));
        notify("Zona guardada");
      }
      setEditing(null);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (a: Area) => {
    setErr(null);
    try {
      await api(`/admin/areas/${a.id}`, { method: "DELETE" });
      onChange(areas.filter((x) => x.id !== a.id));
      notify("Zona borrada");
    } catch (e) {
      setErr(errorMessage(e));
    }
  };

  const form = (
    <form
      className="grid gap-3 rounded-card border border-line bg-surface-2/50 p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="text-[13px]"><span className="label">Nombre</span><input required minLength={2} className="field h-10" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value, slug: editing === "new" ? slugify(e.target.value) : draft.slug })} /></label>
      <label className="text-[13px]"><span className="label">Nombre en inglés</span><input className="field h-10" value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} /></label>
      <label className="text-[13px]"><span className="label">Personas a la vez</span><input type="number" required min={1} max={500} className="field h-10" value={draft.capacity} onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })} /></label>
      <label className="text-[13px]"><span className="label">Grupo máximo por reserva</span><input type="number" required min={1} max={60} className="field h-10" value={draft.maxPartySize} onChange={(e) => setDraft({ ...draft, maxPartySize: Number(e.target.value) })} /></label>
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="accent-[var(--color-primary)]" /> Recibe reservas en línea</label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancelar</button>
        <button disabled={busy} className="btn-primary btn-sm">{busy ? "Guardando…" : "Guardar"}</button>
      </div>
    </form>
  );

  return (
    <Panel
      title="Zonas del salón"
      description="Capacidad por franja de cada zona para las reservas en línea. Una mesa ocupa su zona durante 90 a 150 minutos según el grupo."
      actions={editing !== "new" && <button className="btn-outline btn-sm" onClick={() => open("new", EMPTY)}><PlusIcon className="h-4 w-4" /> Zona</button>}
    >
      {err && <p className="error-text mb-3">{err}</p>}
      {editing === "new" && <div className="mb-3">{form}</div>}
      {areas.length === 0 && editing !== "new" ? (
        <p className="text-sm text-muted">Sin zonas: agrega al menos una para recibir reservas en línea en esta sede.</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {areas.map((a) => (
            <li key={a.id} className="py-2">
              {editing === a.id ? (
                form
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <span className="font-medium">{a.name}</span>
                    {!a.active && <Badge>Inactiva</Badge>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-muted">{a.capacity} personas · grupos hasta {a.maxPartySize}</span>
                    <button className="btn-ghost btn-sm" onClick={() => open(a.id, toDraft(a))}>Editar</button>
                    <button className="btn-ghost btn-sm px-2 text-danger" aria-label={`Borrar ${a.name}`} onClick={() => remove(a)}><TrashIcon className="h-4 w-4" /></button>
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
