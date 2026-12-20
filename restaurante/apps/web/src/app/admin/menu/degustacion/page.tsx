"use client";

import { useEffect, useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useToast } from "@/components/admin/ui";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatCop } from "@/lib/format";
import { MenuTabs } from "../shared";

type Course = { name: string; nameEn: string; description: string; descriptionEn: string; pairing: string; pairingEn: string };
type Tasting = {
  id: string; slug: string; name: string; nameEn: string | null; description: string; descriptionEn: string | null; price: number; pairingPrice: number | null; active: boolean; isDemo: boolean;
  courses: { name: string; nameEn: string | null; description: string; descriptionEn: string | null; pairing: string | null; pairingEn: string | null }[];
};
type Form = { name: string; nameEn: string; slug: string; description: string; descriptionEn: string; price: string; pairingPrice: string; active: boolean; courses: Course[] };

const blankCourse = (): Course => ({ name: "", nameEn: "", description: "", descriptionEn: "", pairing: "", pairingEn: "" });
const toForm = (m: Tasting): Form => ({
  name: m.name, nameEn: m.nameEn ?? "", slug: m.slug, description: m.description, descriptionEn: m.descriptionEn ?? "", price: String(m.price),
  pairingPrice: m.pairingPrice == null ? "" : String(m.pairingPrice), active: m.active,
  courses: m.courses.map((c) => ({ name: c.name, nameEn: c.nameEn ?? "", description: c.description, descriptionEn: c.descriptionEn ?? "", pairing: c.pairing ?? "", pairingEn: c.pairingEn ?? "" })),
});
const NEW: Form = { name: "", nameEn: "", slug: "", description: "", descriptionEn: "", price: "", pairingPrice: "", active: true, courses: [blankCourse()] };

export default function AdminTasting() {
  const { data, error, setData } = useAdminData<Tasting[]>("/admin/menu/tasting");
  const [selected, setSelected] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (data && selected === null) {
      if (data[0]) {
        setSelected(data[0].id);
        setForm(toForm(data[0]));
      }
    }
  }, [data, selected]);

  const pick = (id: string | "new") => {
    setSelected(id);
    setFormError(null);
    const m = data?.find((x) => x.id === id);
    setForm(m ? toForm(m) : structuredClone(NEW));
  };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const setCourse = (i: number, c: Partial<Course>) => form && set("courses", form.courses.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const moveCourse = (i: number, dir: -1 | 1) => {
    if (!form) return;
    const next = [...form.courses];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    set("courses", next);
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setFormError(null);
    try {
      const isNew = selected === "new";
      const body = { ...form, price: Number(form.price), pairingPrice: form.pairingPrice === "" ? null : Number(form.pairingPrice) };
      const saved = await api<Tasting>(isNew ? "/admin/menu/tasting" : `/admin/menu/tasting/${selected}`, { method: isNew ? "POST" : "PUT", json: body });
      setData((l) => (isNew ? [...(l ?? []), saved] : l?.map((x) => (x.id === saved.id ? saved : x)) ?? l));
      setSelected(saved.id);
      setForm(toForm(saved));
      toast.show("Menú de degustación guardado");
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const m = data?.find((x) => x.id === selected);
    if (!m || !window.confirm(`¿Borrar «${m.name}»? Si solo quieres pausarlo, desactívalo.`)) return;
    try {
      await api(`/admin/menu/tasting/${m.id}`, { method: "DELETE" });
      const rest = data!.filter((x) => x.id !== m.id);
      setData(rest);
      setSelected(rest[0]?.id ?? null);
      setForm(rest[0] ? toForm(rest[0]) : null);
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  return (
    <>
      <AdminTitle title="Menú" subtitle="Menús de degustación de la noche: tiempos, maridaje y precio por persona. Aparecen al final de la carta." actions={<button className="btn-primary btn-sm" onClick={() => pick("new")}><PlusIcon className="h-4 w-4" /> Nuevo menú</button>} />
      <MenuTabs />
      <ErrorBox message={error} />
      {!data && !error && <Loading />}
      {data && (
        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <ul className="card h-fit divide-y divide-line">
            {data.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => pick(m.id)} className={`w-full px-4 py-3 text-left ${selected === m.id ? "bg-surface-2" : "hover:bg-surface-2/50"}`}>
                  <span className="block font-semibold">{m.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                    {m.courses.length} tiempos · {formatCop(m.price)} {!m.active && <Badge>Inactivo</Badge>} {m.isDemo && <Badge tone="warn">Demo</Badge>}
                  </span>
                </button>
              </li>
            ))}
            {data.length === 0 && <li className="px-4 py-6 text-sm text-muted">Aún no hay menús de degustación.</li>}
          </ul>

          {form && (
            <form onSubmit={save} className="space-y-6">
              <Panel title={selected === "new" ? "Nuevo menú de degustación" : "Datos del menú"}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nombre (español)"><input className="field" required minLength={2} maxLength={100} value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
                  <Field label="Nombre (inglés)"><input className="field" maxLength={100} value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} /></Field>
                  <Field label="Descripción (español)" className="sm:col-span-2"><textarea className="field-area" required maxLength={600} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
                  <Field label="Descripción (inglés)" className="sm:col-span-2"><textarea className="field-area" maxLength={600} value={form.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} /></Field>
                  <Field label="Precio por persona (COP)"><input className="field" required inputMode="numeric" pattern="\d+" value={form.price} onChange={(e) => set("price", e.target.value)} /></Field>
                  <Field label="Maridaje por persona (opcional)"><input className="field" inputMode="numeric" pattern="\d*" value={form.pairingPrice} onChange={(e) => set("pairingPrice", e.target.value)} /></Field>
                  <div className="sm:col-span-2"><Toggle checked={form.active} onChange={(v) => set("active", v)} label="Visible en la carta" /></div>
                </div>
              </Panel>
              <Panel title={`Tiempos (${form.courses.length})`} actions={<button type="button" className="btn-ghost btn-sm" onClick={() => set("courses", [...form.courses, blankCourse()])}><PlusIcon className="h-4 w-4" /> Tiempo</button>}>
                <ol className="space-y-4">
                  {form.courses.map((c, i) => (
                    <li key={i} className="rounded-card border border-line p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <span className="h-display text-2xl text-primary tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                        <span className="ml-auto flex gap-1">
                          <button type="button" className="btn-ghost btn-sm px-2" disabled={i === 0} onClick={() => moveCourse(i, -1)} aria-label="Subir tiempo"><ArrowUpIcon className="h-4 w-4" /></button>
                          <button type="button" className="btn-ghost btn-sm px-2" disabled={i === form.courses.length - 1} onClick={() => moveCourse(i, 1)} aria-label="Bajar tiempo"><ArrowDownIcon className="h-4 w-4" /></button>
                          <button type="button" className="btn-ghost btn-sm px-2 text-danger" disabled={form.courses.length === 1} onClick={() => set("courses", form.courses.filter((_, j) => j !== i))} aria-label="Quitar tiempo"><TrashIcon className="h-4 w-4" /></button>
                        </span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Plato"><input className="field" required value={c.name} onChange={(e) => setCourse(i, { name: e.target.value })} /></Field>
                        <Field label="Plato (inglés)"><input className="field" value={c.nameEn} onChange={(e) => setCourse(i, { nameEn: e.target.value })} /></Field>
                        <Field label="Descripción"><input className="field" required value={c.description} onChange={(e) => setCourse(i, { description: e.target.value })} /></Field>
                        <Field label="Descripción (inglés)"><input className="field" value={c.descriptionEn} onChange={(e) => setCourse(i, { descriptionEn: e.target.value })} /></Field>
                        <Field label="Maridaje"><input className="field" value={c.pairing} onChange={(e) => setCourse(i, { pairing: e.target.value })} /></Field>
                        <Field label="Maridaje (inglés)"><input className="field" value={c.pairingEn} onChange={(e) => setCourse(i, { pairingEn: e.target.value })} /></Field>
                      </div>
                    </li>
                  ))}
                </ol>
              </Panel>
              <ErrorBox message={formError} />
              <div className="flex gap-2">
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
                {selected !== "new" && <button type="button" className="btn-ghost text-danger" onClick={remove}><TrashIcon className="h-4 w-4" /> Borrar</button>}
              </div>
            </form>
          )}
        </div>
      )}
      {toast.node}
    </>
  );
}
