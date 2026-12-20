"use client";

import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useToast } from "@/components/admin/ui";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { MEAL_SERVICES, type MealService } from "@/lib/menu";
import { CheckGroup, MenuTabs, SERVICE_LABELS, type AdminCategory } from "../shared";

type Form = { name: string; nameEn: string; slug: string; description: string; descriptionEn: string; image: string; services: MealService[]; active: boolean };
const EMPTY: Form = { name: "", nameEn: "", slug: "", description: "", descriptionEn: "", image: "", services: [], active: true };
const toForm = (c: AdminCategory): Form => ({
  name: c.name, nameEn: c.nameEn ?? "", slug: c.slug, description: c.description ?? "", descriptionEn: c.descriptionEn ?? "", image: c.image ?? "", services: c.services, active: c.active,
});

export default function AdminCategories() {
  const { data, error, setData } = useAdminData<AdminCategory[]>("/admin/menu/categories");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const open = (c: AdminCategory | null) => {
    setEditing(c ? c.id : "new");
    setForm(c ? toForm(c) : EMPTY);
    setFormError(null);
  };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: "name" | "nameEn" | "slug" | "description" | "descriptionEn" | "image") => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value) });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const isNew = editing === "new";
      await api(isNew ? "/admin/menu/categories" : `/admin/menu/categories/${editing}`, { method: isNew ? "POST" : "PATCH", json: form });
      setData(await api<AdminCategory[]>("/admin/menu/categories"));
      setEditing(null);
      toast.show(isNew ? "Categoría creada" : "Categoría guardada");
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function reorder(list: AdminCategory[], i: number, dir: -1 | 1) {
    const next = [...list];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    setData(next);
    try {
      setData(await api<AdminCategory[]>("/admin/menu/categories/order", { method: "PUT", json: { ids: next.map((c) => c.id) } }));
    } catch (err) {
      setFormError(errorMessage(err));
      setData(list);
    }
  }

  async function remove(c: AdminCategory) {
    if (!window.confirm(`¿Borrar la categoría «${c.name}»?`)) return;
    try {
      await api(`/admin/menu/categories/${c.id}`, { method: "DELETE" });
      setData((l) => l?.filter((x) => x.id !== c.id) ?? l);
      toast.show("Categoría borrada");
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  const formPanel = (
    <Panel title={editing === "new" ? "Nueva categoría" : "Editar categoría"} className="mb-6">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre (español)"><input className="field" required minLength={2} maxLength={60} {...text("name")} /></Field>
        <Field label="Nombre (inglés)"><input className="field" maxLength={60} {...text("nameEn")} /></Field>
        <Field label="Descripción (español)"><input className="field" maxLength={300} {...text("description")} /></Field>
        <Field label="Descripción (inglés)"><input className="field" maxLength={300} {...text("descriptionEn")} /></Field>
        <Field label="Foto (URL, opcional)"><input className="field" type="url" {...text("image")} /></Field>
        <Field label="Identificador" hint="Se usa en el enlace #cat-… de la carta. Vacío = se arma con el nombre."><input className="field" {...text("slug")} /></Field>
        <div className="sm:col-span-2">
          <p className="label">Horario</p>
          <CheckGroup options={MEAL_SERVICES} value={form.services} onChange={(v) => set("services", v)} labels={SERVICE_LABELS} />
          <p className="mt-1.5 text-[12px] text-muted">Sin marcar = todo el día. El menú QR de las mesas abre en el horario actual.</p>
        </div>
        <div className="sm:col-span-2"><Toggle checked={form.active} onChange={(v) => set("active", v)} label="Visible en la carta" /></div>
        <ErrorBox message={formError} />
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" className="btn-primary btn-sm" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancelar</button>
        </div>
      </form>
    </Panel>
  );

  return (
    <>
      <AdminTitle
        title="Menú"
        subtitle="Las categorías ordenan la carta. Una categoría sin platos visibles no aparece en el sitio."
        actions={<button className="btn-primary btn-sm" onClick={() => open(null)}><PlusIcon className="h-4 w-4" /> Nueva categoría</button>}
      />
      <MenuTabs />
      {editing && formPanel}
      <ErrorBox message={error || (!editing ? formError : null)} />
      {!data && !error && <Loading />}
      {data && (
        <ul className="card divide-y divide-line">
          {data.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
              <div className="flex flex-col">
                <button type="button" className="p-1 text-muted hover:text-fg disabled:opacity-30" disabled={i === 0} onClick={() => reorder(data, i, -1)} aria-label={`Subir ${c.name}`}><ArrowUpIcon className="h-4 w-4" /></button>
                <button type="button" className="p-1 text-muted hover:text-fg disabled:opacity-30" disabled={i === data.length - 1} onClick={() => reorder(data, i, 1)} aria-label={`Bajar ${c.name}`}><ArrowDownIcon className="h-4 w-4" /></button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {c.name}
                  {!c.active && <Badge>Oculta</Badge>}
                  {c.isDemo && <Badge tone="warn">Demo</Badge>}
                </p>
                <p className="text-[13px] text-muted">
                  {c._count.dishes} plato{c._count.dishes === 1 ? "" : "s"} · {c.services.length ? c.services.map((s) => SERVICE_LABELS[s]).join(", ") : "Todo el día"}
                  {c.nameEn && <> · EN: {c.nameEn}</>}
                </p>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={() => open(c)}>Editar</button>
              <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => remove(c)} disabled={c._count.dishes > 0} title={c._count.dishes > 0 ? "Mueve o borra sus platos primero" : "Borrar"} aria-label={`Borrar ${c.name}`}>
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {toast.node}
    </>
  );
}
