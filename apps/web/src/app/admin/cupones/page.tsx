"use client";

import { useState } from "react";
import { AdminTitle, ErrorBox, Loading, Panel, Table, useAdminData } from "@/components/admin/ui";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop, formatDate } from "@/lib/format";

type Coupon = {
  id: string; code: string; description: string | null; type: "PERCENT" | "FIXED"; value: number; minSubtotal: number;
  maxUses: number | null; usedCount: number; startsAt: string | null; endsAt: string | null; active: boolean;
};
const EMPTY = { code: "", description: "", type: "PERCENT" as Coupon["type"], value: "10", minSubtotal: "0", maxUses: "", startsAt: "", endsAt: "", active: true };
const day = (d: string | null) => (d ? d.slice(0, 10) : "");

export default function CouponsPage() {
  const { data, error, reload } = useAdminData<Coupon[]>("/admin/coupons");
  const { notify } = useToast();
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const [f, setF] = useState(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);

  const open = (c: Coupon | "new") => {
    setEditing(c);
    setFormError(null);
    setF(c === "new" ? EMPTY : { code: c.code, description: c.description ?? "", type: c.type, value: String(c.value), minSubtotal: String(c.minSubtotal), maxUses: c.maxUses ? String(c.maxUses) : "", startsAt: day(c.startsAt), endsAt: day(c.endsAt), active: c.active });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      code: f.code, description: f.description, type: f.type, value: Number(f.value), minSubtotal: Number(f.minSubtotal) || 0,
      maxUses: f.maxUses ? Number(f.maxUses) : null,
      startsAt: f.startsAt ? new Date(`${f.startsAt}T00:00:00-05:00`).toISOString() : null,
      endsAt: f.endsAt ? new Date(`${f.endsAt}T23:59:59-05:00`).toISOString() : null,
      active: f.active,
    };
    try {
      if (editing === "new") await api("/admin/coupons", { method: "POST", json: body });
      else if (editing) await api(`/admin/coupons/${editing.id}`, { method: "PUT", json: body });
      notify("Cupón guardado", { tone: "success" });
      setEditing(null);
      reload();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  const remove = async (c: Coupon) => {
    if (!window.confirm(`¿Eliminar el cupón ${c.code}?`)) return;
    await api(`/admin/coupons/${c.id}`, { method: "DELETE" }).then(reload, (e) => notify(errorMessage(e), { tone: "error" }));
  };

  return (
    <>
      <AdminTitle title="Descuentos" subtitle="Cupones que el cliente escribe en el carrito o el checkout. El descuento siempre se calcula en el servidor." actions={<button onClick={() => open("new")} className="btn-primary btn-sm h-10">Nuevo cupón</button>} />
      <ErrorBox message={error} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        {!data ? <Loading /> : (
          <Table head={["Código", "Descuento", "Mínimo", "Usos", "Vigencia", ""]} empty={data.length === 0}>
            {data.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-mono font-semibold">{c.code}</p>
                  {c.description && <p className="text-xs text-mute">{c.description}</p>}
                </td>
                <td className="px-4 py-3">{c.type === "PERCENT" ? `${c.value}%` : formatCop(c.value)}</td>
                <td className="px-4 py-3 tabular-nums">{c.minSubtotal ? formatCop(c.minSubtotal) : "—"}</td>
                <td className="px-4 py-3 tabular-nums">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ""}</td>
                <td className="px-4 py-3 text-xs">
                  <span className={cx("badge mb-1", c.active ? "bg-ink text-paper" : "bg-bone text-mute")}>{c.active ? "Activo" : "Inactivo"}</span>
                  <span className="block text-mute">{c.startsAt ? formatDate(c.startsAt) : "Siempre"} → {c.endsAt ? formatDate(c.endsAt) : "sin fin"}</span>
                </td>
                <td className="px-4 py-3 text-right text-xs">
                  <button onClick={() => open(c)} className="mr-3 hover:underline">Editar</button>
                  <button onClick={() => remove(c)} className="text-sale hover:underline">Eliminar</button>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {editing && (
          <Panel title={editing === "new" ? "Nuevo cupón" : `Editar ${editing.code}`}>
            <form onSubmit={save} className="space-y-4">
              <ErrorBox message={formError} />
              <label className="block"><span className="label">Código</span><input required pattern="[A-Za-z0-9_\-]{3,40}" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} className="field font-mono" /></label>
              <label className="block"><span className="label">Descripción</span><input maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="field" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="label">Tipo</span>
                  <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Coupon["type"] })} className="field">
                    <option value="PERCENT">Porcentaje</option><option value="FIXED">Valor fijo (COP)</option>
                  </select>
                </label>
                <label className="block"><span className="label">{f.type === "PERCENT" ? "Porcentaje" : "Valor COP"}</span><input required type="number" min={1} max={f.type === "PERCENT" ? 90 : undefined} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} className="field" /></label>
                <label className="block"><span className="label">Compra mínima</span><input type="number" min={0} step={1000} value={f.minSubtotal} onChange={(e) => setF({ ...f, minSubtotal: e.target.value })} className="field" /></label>
                <label className="block"><span className="label">Usos máximos</span><input type="number" min={1} value={f.maxUses} placeholder="Ilimitado" onChange={(e) => setF({ ...f, maxUses: e.target.value })} className="field" /></label>
                <label className="block"><span className="label">Desde</span><input type="date" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} className="field" /></label>
                <label className="block"><span className="label">Hasta</span><input type="date" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} className="field" /></label>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Activo</label>
              <div className="flex gap-2">
                <button className="btn-primary btn-sm flex-1">Guardar</button>
                <button type="button" onClick={() => setEditing(null)} className="btn-outline btn-sm">Cancelar</button>
              </div>
            </form>
          </Panel>
        )}
      </div>
    </>
  );
}
