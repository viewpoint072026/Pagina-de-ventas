"use client";

import Image from "next/image";
import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, useAdminData, useToast } from "@/components/admin/ui";
import { ConfirmButton, uploadImage } from "@/components/admin/ConfirmButton";
import { PlusIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";

type Member = { id: string; name: string; role: string; roleEn: string | null; bio: string; bioEn: string | null; photo: string | null; active: boolean; isDemo: boolean };
const blank = { name: "", role: "", roleEn: "", bio: "", bioEn: "", photo: "", active: true };

/** Equipo que aparece en Nosotros y en la historia del inicio (los tres primeros). */
export default function AdminTeam() {
  const { data, error, reload, setData } = useAdminData<Member[]>("/admin/team");
  const toast = useToast();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function save() {
    setErr(null);
    try {
      if (editing) await api(`/admin/team/${editing}`, { method: "PATCH", json: form });
      else await api("/admin/team", { method: "POST", json: form });
      toast.show("Equipo actualizado");
      setEditing(null);
      setAdding(false);
      reload();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function move(index: number, delta: number) {
    if (!data) return;
    const ids = data.map((m) => m.id);
    const j = index + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    setData(await api<Member[]>("/admin/team/order", { method: "PUT", json: { ids } }));
  }

  return (
    <>
      <AdminTitle
        title="Equipo"
        subtitle="Chef, cocina, sala y barra. Aparecen en Nosotros; los tres primeros también en la historia del inicio."
        actions={!adding && !editing && <button className="btn-primary btn-sm" onClick={() => { setForm(blank); setAdding(true); }}><PlusIcon className="h-4 w-4" /> Agregar persona</button>}
      />
      <ErrorBox message={error ?? err} />
      {(adding || editing) && (
        <Panel title={editing ? "Editar persona" : "Nueva persona"} className="mb-6">
          <div className="grid gap-5 md:grid-cols-[160px_1fr]">
            <div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-card border border-line bg-surface-2">
                {form.photo && <Image src={form.photo} alt="" fill sizes="160px" className="object-cover" unoptimized={!form.photo.includes("unsplash")} />}
              </div>
              <label className="btn-outline btn-sm mt-3 w-full cursor-pointer">
                {uploading ? "Subiendo…" : "Subir foto"}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setUploading(true);
                  try { const url = await uploadImage(f, "equipo"); setForm((v) => ({ ...v, photo: url })); } catch (e2) { setErr(errorMessage(e2)); } finally { setUploading(false); }
                }} />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre"><input className="field" value={form.name} onChange={set("name")} /></Field>
              <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[var(--color-primary)]" /> Visible en el sitio
              </label>
              <Field label="Cargo (español)"><input className="field" value={form.role} onChange={set("role")} placeholder="Chef ejecutiva" /></Field>
              <Field label="Cargo (inglés)"><input className="field" value={form.roleEn ?? ""} onChange={set("roleEn")} placeholder="Executive chef" /></Field>
              <Field label="Biografía (español)" className="sm:col-span-2"><textarea className="field-area" maxLength={800} value={form.bio} onChange={set("bio")} /></Field>
              <Field label="Biografía (inglés)" hint="Opcional: si falta, se usa el español." className="sm:col-span-2"><textarea className="field-area" maxLength={800} value={form.bioEn ?? ""} onChange={set("bioEn")} /></Field>
              <div className="flex gap-2 sm:col-span-2">
                <button className="btn-primary btn-sm" disabled={uploading} onClick={save}>Guardar</button>
                <button className="btn-ghost btn-sm" onClick={() => { setEditing(null); setAdding(false); }}>Cancelar</button>
              </div>
            </div>
          </div>
        </Panel>
      )}
      {!data ? (
        <Loading />
      ) : (
        <div className="space-y-3">
          {data.map((m, i) => (
            <section key={m.id} className="card flex flex-wrap items-center gap-4 p-4">
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-surface-2">
                {m.photo && <Image src={m.photo} alt="" fill sizes="64px" className="object-cover" unoptimized={!m.photo.includes("unsplash")} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{m.name} {!m.active && <Badge tone="warn">Oculto</Badge>} {m.isDemo && <Badge tone="warn">Demo</Badge>}</p>
                <p className="text-sm text-muted">{m.role}</p>
              </div>
              <div className="flex items-center gap-1">
                <button className="btn-ghost btn-sm" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button className="btn-ghost btn-sm" aria-label="Bajar" disabled={i === data.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button className="btn-outline btn-sm" onClick={() => { setAdding(false); setEditing(m.id); setForm({ name: m.name, role: m.role, roleEn: m.roleEn ?? "", bio: m.bio, bioEn: m.bioEn ?? "", photo: m.photo ?? "", active: m.active }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                <ConfirmButton onConfirm={async () => { await api(`/admin/team/${m.id}`, { method: "DELETE" }); toast.show("Persona eliminada"); reload(); }} />
              </div>
            </section>
          ))}
        </div>
      )}
      {toast.node}
    </>
  );
}
