"use client";

import Image from "next/image";
import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, useAdminData, useToast } from "@/components/admin/ui";
import { ConfirmButton, uploadImage } from "@/components/admin/ConfirmButton";
import { PlusIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";

type Category = "COMIDA" | "LUGAR" | "EVENTOS";
type Img = { id: string; url: string; alt: string; altEn: string | null; category: Category; active: boolean; isDemo: boolean };
const CATEGORIES: Record<Category, string> = { COMIDA: "Comida", LUGAR: "El lugar", EVENTOS: "Eventos" };
const blank = { url: "", alt: "", altEn: "", category: "COMIDA" as Category, active: true };

/** Galería del sitio: subir fotos, texto alternativo bilingüe, categoría, orden y visibilidad. */
export default function AdminGallery() {
  const { data, error, reload, setData } = useAdminData<Img[]>("/admin/gallery");
  const toast = useToast();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setErr(null);
    try {
      if (editing) await api(`/admin/gallery/${editing}`, { method: "PATCH", json: form });
      else await api("/admin/gallery", { method: "POST", json: form });
      toast.show(editing ? "Foto actualizada" : "Foto agregada");
      setForm(blank);
      setEditing(null);
      setAdding(false);
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function move(index: number, delta: number) {
    if (!data) return;
    const ids = data.map((g) => g.id);
    const j = index + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    try {
      setData(await api<Img[]>("/admin/gallery/order", { method: "PUT", json: { ids } }));
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  const formOpen = adding || editing;
  return (
    <>
      <AdminTitle
        title="Galería"
        subtitle="Fotos de la comida, el lugar y los eventos. Las primeras ocho salen en el inicio. Escribe un texto alternativo que describa la foto: ayuda a personas con lectores de pantalla y a Google."
        actions={!formOpen && <button className="btn-primary btn-sm" onClick={() => { setForm(blank); setAdding(true); }}><PlusIcon className="h-4 w-4" /> Agregar foto</button>}
      />
      <ErrorBox message={error ?? err} />
      {formOpen && (
        <Panel title={editing ? "Editar foto" : "Nueva foto"} className="mb-6">
          <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
            <div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-card border border-line bg-surface-2">
                {form.url && <Image src={form.url} alt="" fill sizes="220px" className="object-cover" unoptimized={!form.url.includes("unsplash")} />}
              </div>
              <label className="btn-outline btn-sm mt-3 w-full cursor-pointer">
                {uploading ? "Subiendo…" : form.url ? "Cambiar imagen" : "Subir imagen"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    setErr(null);
                    try {
                      const url = await uploadImage(f, "galeria");
                      setForm((v) => ({ ...v, url }));
                    } catch (e2) {
                      setErr(errorMessage(e2));
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
              <p className="mt-1 text-[12px] text-muted">JPG, PNG, WebP o AVIF, máx. 5 MB.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Texto alternativo (español)" className="sm:col-span-2"><input className="field" value={form.alt} maxLength={140} onChange={(e) => setForm({ ...form, alt: e.target.value })} placeholder="Punta de anca a la leña con chimichurri" /></Field>
              <Field label="Texto alternativo (inglés)" hint="Opcional: si falta, se usa el español." className="sm:col-span-2"><input className="field" value={form.altEn ?? ""} maxLength={140} onChange={(e) => setForm({ ...form, altEn: e.target.value })} /></Field>
              <Field label="Categoría">
                <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
                  {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[var(--color-primary)]" /> Visible en el sitio
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <button className="btn-primary btn-sm" disabled={!form.url || uploading} onClick={save}>Guardar</button>
                <button className="btn-ghost btn-sm" onClick={() => { setEditing(null); setAdding(false); }}>Cancelar</button>
              </div>
            </div>
          </div>
        </Panel>
      )}
      {!data ? (
        <Loading />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((g, i) => (
            <li key={g.id} className="card overflow-hidden">
              <div className="relative aspect-[4/3] bg-surface-2">
                <Image src={g.url} alt={g.alt} fill sizes="(min-width: 1280px) 33vw, 50vw" className={g.active ? "object-cover" : "object-cover opacity-40"} unoptimized={!g.url.includes("unsplash")} />
                <span className="absolute top-2 left-2 flex gap-1">
                  <Badge>{CATEGORIES[g.category]}</Badge>
                  {!g.active && <Badge tone="warn">Oculta</Badge>}
                  {i < 8 && g.active && <Badge tone="primary">En el inicio</Badge>}
                </span>
              </div>
              <div className="p-4">
                <p className="line-clamp-2 text-sm">{g.alt}</p>
                <div className="mt-3 flex flex-wrap items-center gap-1">
                  <button className="btn-ghost btn-sm" aria-label="Mover antes" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button className="btn-ghost btn-sm" aria-label="Mover después" disabled={i === data.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button className="btn-outline btn-sm" onClick={() => { setAdding(false); setEditing(g.id); setForm({ url: g.url, alt: g.alt, altEn: g.altEn ?? "", category: g.category, active: g.active }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                  <ConfirmButton className="ml-auto" onConfirm={async () => { await api(`/admin/gallery/${g.id}`, { method: "DELETE" }); toast.show("Foto eliminada"); reload(); }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {toast.node}
    </>
  );
}
