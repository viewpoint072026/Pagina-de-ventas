"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/store/toast";
import { PinIcon, PlusIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { DEPARTMENTS } from "@/lib/site";
import type { Address } from "@/lib/types";

const EMPTY = { label: "Casa", fullName: "", phone: "", line1: "", line2: "", city: "", department: "", postalCode: "", notes: "", isDefault: false };

export default function AddressesPage() {
  const { notify } = useToast();
  const [list, setList] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<(typeof EMPTY & { id?: string }) | null>(null);
  const [error, setError] = useState("");

  const load = () => api<Address[]>("/me/addresses").then(setList).catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    load();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError("");
    const { id, ...body } = editing;
    const json = { ...body, phone: body.phone.replace(/[\s-]/g, ""), line2: body.line2 || undefined, postalCode: body.postalCode || undefined, notes: body.notes || undefined };
    try {
      await api(id ? `/me/addresses/${id}` : "/me/addresses", { method: id ? "PUT" : "POST", json });
      setEditing(null);
      notify("Dirección guardada", { tone: "success" });
      load();
    } catch (e2) {
      setError(errorMessage(e2));
    }
  };

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setEditing((x) => x && { ...x, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  if (editing) {
    return (
      <form onSubmit={save} className="max-w-2xl space-y-4 border border-line bg-white p-6" noValidate>
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em]">{editing.id ? "Editar dirección" : "Nueva dirección"}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="ad-label">Nombre de la dirección</label><input id="ad-label" className="field" value={editing.label} onChange={set("label")} maxLength={30} /></div>
          <div><label className="label" htmlFor="ad-name">Quién recibe</label><input id="ad-name" className="field" value={editing.fullName} onChange={set("fullName")} /></div>
          <div><label className="label" htmlFor="ad-phone">Celular</label><input id="ad-phone" className="field" value={editing.phone} onChange={set("phone")} /></div>
          <div><label className="label" htmlFor="ad-l1">Dirección</label><input id="ad-l1" className="field" value={editing.line1} onChange={set("line1")} /></div>
          <div><label className="label" htmlFor="ad-l2">Apto, torre, barrio</label><input id="ad-l2" className="field" value={editing.line2} onChange={set("line2")} /></div>
          <div><label className="label" htmlFor="ad-city">Ciudad</label><input id="ad-city" className="field" value={editing.city} onChange={set("city")} /></div>
          <div>
            <label className="label" htmlFor="ad-dep">Departamento</label>
            <select id="ad-dep" className="field" value={editing.department} onChange={set("department")}>
              <option value="">Selecciona…</option>
              {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="ad-zip">Código postal</label><input id="ad-zip" className="field" value={editing.postalCode} onChange={set("postalCode")} maxLength={6} /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-ink" checked={editing.isDefault} onChange={set("isDefault")} /> Usar como dirección principal</label>
        {error && <p className="text-sm text-sale">{error}</p>}
        <div className="flex gap-3">
          <button className="btn-primary">Guardar</button>
          <button type="button" onClick={() => setEditing(null)} className="btn-outline">Cancelar</button>
        </div>
      </form>
    );
  }

  return (
    <div>
      {error && <p className="mb-4 text-sm text-sale">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {list?.map((a) => (
          <div key={a.id} className="flex flex-col border border-line bg-white p-5 text-sm">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 font-semibold"><PinIcon className="h-4 w-4" /> {a.label}</p>
              {a.isDefault && <span className="badge bg-ink text-paper">Principal</span>}
            </div>
            <p className="mt-3">{a.fullName}</p>
            <p className="text-mute">{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p>
            <p className="text-mute">{a.city}, {a.department}</p>
            <p className="text-mute">{a.phone}</p>
            <div className="mt-4 flex gap-4 text-xs">
              <button onClick={() => setEditing({ ...EMPTY, ...a, line2: a.line2 ?? "", postalCode: a.postalCode ?? "", notes: a.notes ?? "" })} className="underline">Editar</button>
              <button
                onClick={async () => {
                  await api(`/me/addresses/${a.id}`, { method: "DELETE" }).catch((e) => setError(errorMessage(e)));
                  load();
                }}
                className="text-sale underline"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
        <button onClick={() => setEditing({ ...EMPTY })} className="flex min-h-44 flex-col items-center justify-center gap-2 border border-dashed border-line text-sm hover:border-ink">
          <PlusIcon /> Agregar dirección
        </button>
      </div>
    </div>
  );
}
