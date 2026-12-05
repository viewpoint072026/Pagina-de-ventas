"use client";

import { useState } from "react";
import { AdminTitle, ErrorBox, Loading, Panel, useAdminData } from "@/components/admin/ui";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";

type Kind = "categorias" | "marcas" | "colecciones";
type Item = { id: string; slug: string; name: string; description: string | null; image?: string | null; sortOrder?: number; featured?: boolean; _count: { products: number } };
const TABS: { kind: Kind; label: string; one: string }[] = [
  { kind: "categorias", label: "Categorías", one: "categoría" },
  { kind: "marcas", label: "Marcas", one: "marca" },
  { kind: "colecciones", label: "Colecciones", one: "colección" },
];
const EMPTY = { name: "", slug: "", description: "", image: "", sortOrder: "0", featured: false };

export default function TaxonomyPage() {
  const [kind, setKind] = useState<Kind>("categorias");
  const tab = TABS.find((t) => t.kind === kind)!;
  const { data, error, reload } = useAdminData<Item[]>(`/admin/taxonomy/${kind}`);
  const { notify } = useToast();
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [f, setF] = useState(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);

  const open = (item: Item | "new") => {
    setEditing(item);
    setFormError(null);
    setF(item === "new" ? EMPTY : { name: item.name, slug: item.slug, description: item.description ?? "", image: item.image ?? "", sortOrder: String(item.sortOrder ?? 0), featured: item.featured ?? false });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      name: f.name,
      ...(f.slug ? { slug: f.slug } : {}),
      description: f.description,
      ...(kind !== "marcas" ? { image: f.image || null, sortOrder: Number(f.sortOrder) || 0 } : {}),
      ...(kind === "colecciones" ? { featured: f.featured } : {}),
    };
    try {
      if (editing === "new") await api(`/admin/taxonomy/${kind}`, { method: "POST", json: body });
      else if (editing) await api(`/admin/taxonomy/${kind}/${editing.id}`, { method: "PUT", json: body });
      notify("Guardado", { tone: "success" });
      setEditing(null);
      reload();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  const remove = async (item: Item) => {
    if (!window.confirm(`¿Eliminar «${item.name}»?`)) return;
    try {
      await api(`/admin/taxonomy/${kind}/${item.id}`, { method: "DELETE" });
      notify("Eliminado");
      reload();
    } catch (err) {
      notify(errorMessage(err), { tone: "error" });
    }
  };

  return (
    <>
      <AdminTitle title="Categorías, marcas y colecciones" actions={<button onClick={() => open("new")} className="btn-primary btn-sm h-10">Nueva {tab.one}</button>} />
      <div className="mb-4 flex gap-1.5">
        {TABS.map((t) => (
          <button key={t.kind} onClick={() => { setKind(t.kind); setEditing(null); }} className={cx("chip", kind === t.kind && "chip-on")}>{t.label}</button>
        ))}
      </div>
      <ErrorBox message={error} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="border border-line bg-white">
          {!data ? <div className="p-5"><Loading /></div> : (
            <ul className="divide-y divide-line">
              {data.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-3.5 text-sm">
                  <div className="flex-1">
                    <p className="font-medium">{item.name} {item.featured && <span className="badge ml-1 bg-bone">Destacada</span>}</p>
                    <p className="text-xs text-mute">/{item.slug} · {item._count.products} productos</p>
                  </div>
                  <button onClick={() => open(item)} className="text-xs underline-offset-2 hover:underline">Editar</button>
                  <button onClick={() => remove(item)} className="text-xs text-sale underline-offset-2 hover:underline">Eliminar</button>
                </li>
              ))}
              {data.length === 0 && <li className="px-5 py-10 text-center text-sm text-mute">Sin registros.</li>}
            </ul>
          )}
        </div>
        {editing && (
          <Panel title={editing === "new" ? `Nueva ${tab.one}` : `Editar ${tab.one}`}>
            <form onSubmit={save} className="space-y-4">
              <ErrorBox message={formError} />
              <label className="block"><span className="label">Nombre</span><input required minLength={2} maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="field" /></label>
              <label className="block"><span className="label">Slug (URL, opcional)</span><input value={f.slug} pattern="[a-z0-9-]{2,60}" onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} className="field" /></label>
              <label className="block"><span className="label">Descripción</span><textarea rows={3} maxLength={500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="field-area" /></label>
              {kind !== "marcas" && (
                <>
                  <label className="block"><span className="label">Imagen (URL https)</span><input type="url" value={f.image} onChange={(e) => setF({ ...f, image: e.target.value })} className="field" /></label>
                  <label className="block"><span className="label">Orden</span><input type="number" min={0} value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: e.target.value })} className="field" /></label>
                </>
              )}
              {kind === "colecciones" && (
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} /> Destacar en el inicio</label>
              )}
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
