"use client";

import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useToast } from "@/components/admin/ui";
import { PlusIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatCop, formatDay } from "@/lib/format";
import { bogotaDate } from "@/lib/hours";

type CouponType = "PERCENT" | "FIXED" | "FREE_DELIVERY";
type Coupon = {
  id: string; code: string; description: string | null; type: CouponType; value: number; minSubtotal: number; orderType: "DELIVERY" | "PICKUP" | null;
  maxUses: number | null; usedCount: number; firstOrderOnly: boolean; startsOn: string | null; endsOn: string | null; active: boolean; isDemo: boolean;
};
type Draft = Record<"code" | "description" | "value" | "minSubtotal" | "orderType" | "maxUses" | "startsOn" | "endsOn", string> & { type: CouponType; firstOrderOnly: boolean; active: boolean };

const EMPTY: Draft = { code: "", description: "", type: "PERCENT", value: "10", minSubtotal: "0", orderType: "", maxUses: "", firstOrderOnly: false, startsOn: "", endsOn: "", active: true };
const toDraft = (c: Coupon): Draft => ({
  code: c.code, description: c.description ?? "", type: c.type, value: String(c.value), minSubtotal: String(c.minSubtotal), orderType: c.orderType ?? "",
  maxUses: c.maxUses ? String(c.maxUses) : "", firstOrderOnly: c.firstOrderOnly, startsOn: c.startsOn ?? "", endsOn: c.endsOn ?? "", active: c.active,
});
const toBody = (d: Draft) => ({ ...d, value: d.type === "FREE_DELIVERY" ? 0 : Number(d.value), minSubtotal: Number(d.minSubtotal) });
const benefit = (c: Coupon) => (c.type === "PERCENT" ? `${c.value} % de descuento` : c.type === "FIXED" ? `${formatCop(c.value)} de descuento` : "Domicilio gratis");

/** Estado del cupón hoy: activo, vencido, agotado… */
function state(c: Coupon): { label: string; tone: "ok" | "neutral" | "warn" } {
  const today = bogotaDate();
  if (!c.active) return { label: "Inactivo", tone: "neutral" };
  if (c.endsOn && c.endsOn < today) return { label: "Vencido", tone: "neutral" };
  if (c.maxUses && c.usedCount >= c.maxUses) return { label: "Agotado", tone: "neutral" };
  if (c.startsOn && c.startsOn > today) return { label: "Programado", tone: "warn" };
  return { label: "Activo", tone: "ok" };
}

export default function AdminCoupons() {
  const { data, error, reload } = useAdminData<Coupon[]>("/admin/coupons");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const open = (id: string, d: Draft) => {
    setEditing(id);
    setDraft(d);
    setErr(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      setEditing(null);
      toast.show(msg);
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const text = (k: "code" | "description" | "value" | "minSubtotal" | "orderType" | "maxUses" | "startsOn" | "endsOn") => ({
    value: draft[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft({ ...draft, [k]: e.target.value }),
  });
  const current = data?.find((c) => c.id === editing);

  return (
    <>
      <AdminTitle title="Cupones" subtitle="Descuentos para los pedidos en línea. Se aplica uno por pedido y no descuenta la propina." actions={<button className="btn-primary btn-sm" onClick={() => open("new", EMPTY)}><PlusIcon className="h-4 w-4" /> Cupón</button>} />
      <ErrorBox message={error ?? (editing ? null : err)} />
      {editing && (
        <Panel title={editing === "new" ? "Nuevo cupón" : `Editar ${current?.code ?? ""}`} className="mb-6">
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => api(editing === "new" ? "/admin/coupons" : `/admin/coupons/${editing}`, { method: editing === "new" ? "POST" : "PUT", json: toBody(draft) }), "Cupón guardado");
            }}
          >
            <Field label="Código" hint="Letras sin tilde, números y guiones"><input required className="field uppercase" minLength={3} maxLength={30} {...text("code")} /></Field>
            <Field label="Descuento">
              <select className="field" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as CouponType, value: e.target.value === "PERCENT" ? "10" : e.target.value === "FIXED" ? "10000" : "0" })}>
                <option value="PERCENT">Porcentaje</option><option value="FIXED">Valor fijo</option><option value="FREE_DELIVERY">Domicilio gratis</option>
              </select>
            </Field>
            {draft.type !== "FREE_DELIVERY" && <Field label={draft.type === "PERCENT" ? "Porcentaje (1 a 90)" : "Valor en pesos"}><input required type="number" min={draft.type === "PERCENT" ? 1 : 500} max={draft.type === "PERCENT" ? 90 : 2_000_000} className="field" {...text("value")} /></Field>}
            <Field label="Compra mínima en platos"><input required type="number" min={0} className="field" {...text("minSubtotal")} /></Field>
            <Field label="Aplica para"><select className="field" {...text("orderType")}><option value="">Domicilio y recoger</option><option value="DELIVERY">Solo domicilio</option><option value="PICKUP">Solo recoger</option></select></Field>
            <Field label="Usos en total" hint="Vacío: sin límite"><input type="number" min={1} className="field" {...text("maxUses")} /></Field>
            <Field label="Desde"><input type="date" className="field" {...text("startsOn")} /></Field>
            <Field label="Hasta" hint="Ese día todavía sirve"><input type="date" className="field" {...text("endsOn")} /></Field>
            <Field label="Nota interna"><input className="field" maxLength={160} {...text("description")} /></Field>
            <Toggle checked={draft.firstOrderOnly} onChange={(v) => setDraft({ ...draft, firstOrderOnly: v })} label="Solo primer pedido" description="Se revisa por correo y celular" />
            <Toggle checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Activo" />
            <div className="sm:col-span-2 lg:col-span-3">
              <ErrorBox message={err} />
              <div className="flex flex-wrap gap-2">
                <button disabled={busy} className="btn-primary btn-sm">{busy ? "Guardando…" : "Guardar"}</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancelar</button>
                {current && current.usedCount === 0 && <button type="button" disabled={busy} className="btn-ghost btn-sm ml-auto text-danger" onClick={() => void run(() => api(`/admin/coupons/${current.id}`, { method: "DELETE" }), "Cupón borrado")}>Borrar</button>}
              </div>
            </div>
          </form>
        </Panel>
      )}
      {!data ? !error && <Loading /> : data.length === 0 ? (
        <p className="card p-8 text-center text-sm text-muted">Aún no hay cupones. Crea el primero con el botón de arriba.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {data.map((c) => {
            const s = state(c);
            const rules = [
              c.minSubtotal ? `mínimo ${formatCop(c.minSubtotal)}` : null,
              c.orderType ? (c.orderType === "DELIVERY" ? "solo domicilio" : "solo recoger") : null,
              c.firstOrderOnly ? "primer pedido" : null,
              c.startsOn ? `desde ${formatDay(c.startsOn)}` : null,
              c.endsOn ? `hasta ${formatDay(c.endsOn)}` : null,
            ].filter(Boolean);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{c.code}</span><Badge tone={s.tone}>{s.label}</Badge>{c.isDemo && <Badge>Demostración</Badge>}</p>
                  <p className="mt-0.5">{benefit(c)}{rules.length > 0 && <span className="text-muted"> · {rules.join(" · ")}</span>}</p>
                </div>
                <span className="text-muted tabular-nums">{c.usedCount}{c.maxUses ? ` de ${c.maxUses}` : ""} {c.usedCount === 1 && !c.maxUses ? "uso" : "usos"}</span>
                <button className="btn-ghost btn-sm" onClick={() => open(c.id, toDraft(c))}>Editar</button>
              </li>
            );
          })}
        </ul>
      )}
      {toast.node}
    </>
  );
}
