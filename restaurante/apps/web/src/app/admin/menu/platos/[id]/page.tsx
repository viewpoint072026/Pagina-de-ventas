"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdminTitle, Badge, ErrorBox, Field, Loading, Panel, Toggle, useAdminData, useToast } from "@/components/admin/ui";
import { ArrowDownIcon, ArrowUpIcon, ExternalIcon, ImageIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatCop } from "@/lib/format";
import { ALLERGENS, MEAL_SERVICES, type AllergenCode, type DishTagCode, type MealService } from "@/lib/menu";
import { slugify } from "../../../sedes/shared";
import { ALLERGEN_LABELS, CheckGroup, MenuTabs, SERVICE_LABELS, TAG_LABELS, type AdminCategory, type AdminLocationLite } from "../../shared";

const ALL_TAGS: DishTagCode[] = ["VEGETARIANO", "VEGANO", "SIN_GLUTEN", "PICANTE", "NUEVO", "MAS_PEDIDO"];

type Option = { name: string; nameEn: string; priceDelta: number; isDefault: boolean };
type Group = { name: string; nameEn: string; minSelect: number; maxSelect: number; options: Option[] };
type Form = {
  categoryId: string; name: string; nameEn: string; slug: string; description: string; descriptionEn: string; price: string; image: string;
  tags: DishTagCode[]; allergens: AllergenCode[]; services: MealService[]; calories: string; isDishOfMonth: boolean; active: boolean;
  /** Sedes donde se vende: vacío = todas. */
  locations: { locationId: string; price: string }[];
  modifierGroups: Group[];
};
type ApiDish = {
  id: string; slug: string; categoryId: string; name: string; nameEn: string | null; description: string; descriptionEn: string | null; price: number; image: string | null;
  tags: DishTagCode[]; allergens: AllergenCode[]; services: MealService[]; calories: number | null; isDishOfMonth: boolean; active: boolean; isDemo: boolean; soldOut: boolean;
  locations: { locationId: string; price: number | null }[];
  modifierGroups: { name: string; nameEn: string | null; minSelect: number; maxSelect: number; options: { name: string; nameEn: string | null; priceDelta: number; isDefault: boolean }[] }[];
};

const EMPTY: Form = {
  categoryId: "", name: "", nameEn: "", slug: "", description: "", descriptionEn: "", price: "", image: "", tags: [], allergens: [], services: [],
  calories: "", isDishOfMonth: false, active: true, locations: [], modifierGroups: [],
};

const toForm = (d: ApiDish): Form => ({
  categoryId: d.categoryId, name: d.name, nameEn: d.nameEn ?? "", slug: d.slug, description: d.description, descriptionEn: d.descriptionEn ?? "",
  price: String(d.price), image: d.image ?? "", tags: d.tags, allergens: d.allergens, services: d.services, calories: d.calories == null ? "" : String(d.calories),
  isDishOfMonth: d.isDishOfMonth, active: d.active,
  locations: d.locations.map((l) => ({ locationId: l.locationId, price: l.price == null ? "" : String(l.price) })),
  // Solo los campos que acepta la API (sin id, dishId ni sortOrder).
  modifierGroups: d.modifierGroups.map((g) => ({
    name: g.name, nameEn: g.nameEn ?? "", minSelect: g.minSelect, maxSelect: g.maxSelect,
    options: g.options.map((o) => ({ name: o.name, nameEn: o.nameEn ?? "", priceDelta: o.priceDelta, isDefault: o.isDefault })),
  })),
});

/** Plantillas de grupos de opciones frecuentes en un restaurante. */
const PRESETS: { label: string; group: Group }[] = [
  { label: "Término de la carne", group: { name: "Término de la carne", nameEn: "Doneness", minSelect: 1, maxSelect: 1, options: [["Medio", "Medium rare", true], ["Tres cuartos", "Medium well", false], ["Bien asado", "Well done", false]].map(([name, nameEn, isDefault]) => ({ name: String(name), nameEn: String(nameEn), priceDelta: 0, isDefault: Boolean(isDefault) })) } },
  { label: "Adiciones", group: { name: "Adiciones", nameEn: "Add-ons", minSelect: 0, maxSelect: 3, options: [{ name: "Tocineta", nameEn: "Bacon", priceDelta: 4000, isDefault: false }, { name: "Queso extra", nameEn: "Extra cheese", priceDelta: 3000, isDefault: false }, { name: "Aguacate", nameEn: "Avocado", priceDelta: 3500, isDefault: false }] } },
  { label: "Sin…", group: { name: "Sin…", nameEn: "Without…", minSelect: 0, maxSelect: 3, options: [{ name: "Sin cebolla", nameEn: "No onion", priceDelta: 0, isDefault: false }, { name: "Sin tomate", nameEn: "No tomato", priceDelta: 0, isDefault: false }, { name: "Sin salsa", nameEn: "No sauce", priceDelta: 0, isDefault: false }] } },
  { label: "Grupo vacío", group: { name: "", nameEn: "", minSelect: 0, maxSelect: 1, options: [{ name: "", nameEn: "", priceDelta: 0, isDefault: false }] } },
];

export default function AdminDish() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "nuevo";
  const router = useRouter();
  const { data, error } = useAdminData<ApiDish>(isNew ? null : `/admin/menu/dishes/${id}`);
  const { data: categories } = useAdminData<AdminCategory[]>("/admin/menu/categories");
  const { data: locations } = useAdminData<AdminLocationLite[]>("/admin/locations");
  const [form, setForm] = useState<Form | null>(isNew ? EMPTY : null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);
  useEffect(() => {
    if (isNew && categories?.length) setForm((f) => (f && !f.categoryId ? { ...f, categoryId: categories[0].id } : f));
  }, [isNew, categories]);

  if (!form) return (<><AdminTitle title="Plato" /><MenuTabs /><ErrorBox message={error} />{!error && <Loading />}</>);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const text = (k: "name" | "nameEn" | "slug" | "description" | "descriptionEn" | "price" | "image" | "calories") => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value),
  });
  const setGroup = (i: number, g: Partial<Group>) => set("modifierGroups", form.modifierGroups.map((x, j) => (j === i ? { ...x, ...g } : x)));
  const setOption = (gi: number, oi: number, o: Partial<Option>) => setGroup(gi, { options: form.modifierGroups[gi].options.map((x, j) => (j === oi ? { ...x, ...o } : x)) });
  const move = <T,>(list: T[], i: number, dir: -1 | 1) => {
    const next = [...list];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    return next;
  };
  const everywhere = form.locations.length === 0;

  async function upload(f: File) {
    setUploading(true);
    setSaveError(null);
    try {
      const body = new FormData();
      body.append("file", f);
      const r = await api<{ url: string }>("/admin/uploads?kind=platos", { method: "POST", body });
      set("image", r.url);
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSaveError(null);
    const body = {
      ...form,
      slug: form.slug || slugify(form.name),
      price: Number(form.price),
      locations: form.locations.map((l) => ({ locationId: l.locationId, price: l.price === "" ? null : Number(l.price) })),
      modifierGroups: form.modifierGroups.map((g) => ({ ...g, minSelect: Number(g.minSelect), maxSelect: Number(g.maxSelect), options: g.options.map((o) => ({ ...o, priceDelta: Number(o.priceDelta) || 0 })) })),
    };
    try {
      const saved = await api<ApiDish>(isNew ? "/admin/menu/dishes" : `/admin/menu/dishes/${id}`, { method: isNew ? "POST" : "PUT", json: body });
      if (isNew) {
        router.replace(`/admin/menu/platos/${saved.id}`);
        return;
      }
      setForm(toForm(saved));
      toast.show("Plato guardado. Se verá en el sitio en máximo un minuto.");
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!data || !window.confirm(`¿Borrar «${data.name}» del menú? Los pedidos anteriores conservan su nombre y precio. Si solo quieres sacarlo por un tiempo, ocúltalo.`)) return;
    try {
      await api(`/admin/menu/dishes/${id}`, { method: "DELETE" });
      router.replace("/admin/menu");
    } catch (err) {
      setSaveError(errorMessage(err));
    }
  }

  return (
    <>
      <AdminTitle
        title={isNew ? "Nuevo plato" : data?.name ?? "Plato"}
        subtitle={<><Link href="/admin/menu" className="text-primary hover:underline">Menú</Link>{data?.isDemo && " · plato de demostración (al guardarlo se vuelve real)"}</>}
        actions={!isNew && data && <a href={`/plato/${data.slug}`} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm"><ExternalIcon className="h-4 w-4" /> Ver en el sitio</a>}
      />
      <MenuTabs />
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Panel title="Datos del plato">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre (español)"><input className="field" required minLength={2} maxLength={80} {...text("name")} /></Field>
              <Field label="Nombre (inglés)" hint="Si lo dejas vacío, se muestra el español."><input className="field" maxLength={80} {...text("nameEn")} /></Field>
              <Field label="Descripción (español)" className="sm:col-span-2"><textarea className="field-area" required minLength={2} maxLength={400} {...text("description")} /></Field>
              <Field label="Descripción (inglés)" className="sm:col-span-2"><textarea className="field-area" maxLength={400} {...text("descriptionEn")} /></Field>
              <Field label="Categoría">
                <select className="field" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} required>
                  {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? "" : " (oculta)"}</option>)}
                </select>
              </Field>
              <Field label="Precio (COP)" hint={form.price ? formatCop(Number(form.price) || 0) : "Entero, sin puntos: 34000"}>
                <input className="field" inputMode="numeric" required pattern="\d+" {...text("price")} />
              </Field>
              <Field label="Identificador en la URL" hint={`/plato/${form.slug || slugify(form.name) || "…"}`}><input className="field" placeholder={slugify(form.name)} {...text("slug")} /></Field>
              <Field label="Calorías aproximadas (opcional)"><input className="field" inputMode="numeric" pattern="\d*" {...text("calories")} /></Field>
            </div>
          </Panel>

          <Panel title="Etiquetas, alérgenos y horario">
            <div className="space-y-5">
              <div><p className="label">Etiquetas</p><CheckGroup options={ALL_TAGS} value={form.tags} onChange={(v) => set("tags", v)} labels={TAG_LABELS} /></div>
              <div>
                <p className="label">Alérgenos</p>
                <CheckGroup options={ALLERGENS} value={form.allergens} onChange={(v) => set("allergens", v)} labels={ALLERGEN_LABELS} />
                <p className="mt-1.5 text-[12px] text-muted">Se muestran en la ficha del plato y alimentan el filtro «Sin alérgenos» de la carta.</p>
              </div>
              <div>
                <p className="label">Horario</p>
                <CheckGroup options={MEAL_SERVICES} value={form.services} onChange={(v) => set("services", v)} labels={SERVICE_LABELS} />
                <p className="mt-1.5 text-[12px] text-muted">Sin marcar = el horario de su categoría.</p>
              </div>
            </div>
          </Panel>

          <Panel title="Opciones del plato" description="Término de la carne, adiciones, «sin cebolla»… Las usará el carrito de pedidos." actions={
            <select className="field h-9 w-auto text-[13px]" value="" onChange={(e) => { const p = PRESETS[Number(e.target.value)]; if (p) set("modifierGroups", [...form.modifierGroups, structuredClone(p.group)]); }} aria-label="Agregar grupo de opciones">
              <option value="">+ Agregar grupo…</option>
              {PRESETS.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
            </select>
          }>
            {form.modifierGroups.length === 0 && <p className="text-sm text-muted">Este plato no tiene opciones.</p>}
            <div className="space-y-5">
              {form.modifierGroups.map((g, gi) => (
                <fieldset key={gi} className="rounded-card border border-line p-4">
                  <legend className="sr-only">Grupo {gi + 1}</legend>
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px_90px_auto]">
                    <Field label="Nombre"><input className="field" required value={g.name} onChange={(e) => setGroup(gi, { name: e.target.value })} /></Field>
                    <Field label="En inglés"><input className="field" value={g.nameEn} onChange={(e) => setGroup(gi, { nameEn: e.target.value })} /></Field>
                    <Field label="Mínimo"><input className="field" type="number" min={0} max={20} value={g.minSelect} onChange={(e) => setGroup(gi, { minSelect: Number(e.target.value) })} /></Field>
                    <Field label="Máximo"><input className="field" type="number" min={1} max={20} value={g.maxSelect} onChange={(e) => setGroup(gi, { maxSelect: Number(e.target.value) })} /></Field>
                    <div className="flex items-end gap-1">
                      <button type="button" className="btn-ghost btn-sm px-2" disabled={gi === 0} onClick={() => set("modifierGroups", move(form.modifierGroups, gi, -1))} aria-label="Subir grupo"><ArrowUpIcon className="h-4 w-4" /></button>
                      <button type="button" className="btn-ghost btn-sm px-2" disabled={gi === form.modifierGroups.length - 1} onClick={() => set("modifierGroups", move(form.modifierGroups, gi, 1))} aria-label="Bajar grupo"><ArrowDownIcon className="h-4 w-4" /></button>
                      <button type="button" className="btn-ghost btn-sm px-2 text-danger" onClick={() => set("modifierGroups", form.modifierGroups.filter((_, j) => j !== gi))} aria-label="Quitar grupo"><TrashIcon className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <p className="mt-2 text-[12px] text-muted">
                    {g.minSelect === 0 ? "Opcional" : `Obligatorio: mínimo ${g.minSelect}`} · hasta {g.maxSelect}
                  </p>
                  <table className="mt-3 w-full text-sm">
                    <thead className="text-left text-[12px] text-muted">
                      <tr><th className="pb-1 font-semibold">Opción</th><th className="pb-1 font-semibold">En inglés</th><th className="w-32 pb-1 font-semibold">Valor extra</th><th className="w-20 pb-1 text-center font-semibold">Por defecto</th><th className="w-10" /></tr>
                    </thead>
                    <tbody>
                      {g.options.map((o, oi) => (
                        <tr key={oi}>
                          <td className="py-1 pr-2"><input className="field h-10" required aria-label="Opción" value={o.name} onChange={(e) => setOption(gi, oi, { name: e.target.value })} /></td>
                          <td className="py-1 pr-2"><input className="field h-10" aria-label="Opción en inglés" value={o.nameEn} onChange={(e) => setOption(gi, oi, { nameEn: e.target.value })} /></td>
                          <td className="py-1 pr-2"><input className="field h-10" type="number" min={0} step={500} aria-label="Valor extra" value={o.priceDelta} onChange={(e) => setOption(gi, oi, { priceDelta: Number(e.target.value) })} /></td>
                          <td className="py-1 text-center"><input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" aria-label="Por defecto" checked={o.isDefault} onChange={(e) => setOption(gi, oi, { isDefault: e.target.checked })} /></td>
                          <td className="py-1 text-right"><button type="button" className="p-2 text-muted hover:text-danger" disabled={g.options.length === 1} onClick={() => setGroup(gi, { options: g.options.filter((_, j) => j !== oi) })} aria-label="Quitar opción"><TrashIcon className="h-4 w-4" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => setGroup(gi, { options: [...g.options, { name: "", nameEn: "", priceDelta: 0, isDefault: false }] })}><PlusIcon className="h-4 w-4" /> Opción</button>
                </fieldset>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Foto">
            <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-card bg-surface-2">
              {form.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.image} alt="Foto del plato" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center text-muted"><ImageIcon className="h-10 w-10" /></div>
              )}
            </div>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" id="foto-plato" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <div className="flex gap-2">
              <label htmlFor="foto-plato" className="btn-outline btn-sm flex-1 cursor-pointer">{uploading ? "Subiendo…" : "Subir foto"}</label>
              {form.image && <button type="button" className="btn-ghost btn-sm" onClick={() => set("image", "")}>Quitar</button>}
            </div>
            <Field label="o pega una URL" className="mt-3"><input className="field" type="url" placeholder="https://…" {...text("image")} /></Field>
            <p className="mt-1 text-[12px] text-muted">JPG, PNG, WebP o AVIF de máximo 5 MB. Mejor horizontal (4:3) y con luz natural.</p>
          </Panel>

          <Panel title="Visibilidad">
            <div className="space-y-3">
              <Toggle checked={form.active} onChange={(v) => set("active", v)} label="Visible en la carta" description="Ocúltalo para sacarlo sin borrarlo." />
              <Toggle checked={form.isDishOfMonth} onChange={(v) => set("isDishOfMonth", v)} label="Plato del mes" description="Se destaca en la carta y el inicio. Solo hay uno a la vez." />
              {data?.soldOut && <Badge tone="danger">Agotado hoy (cámbialo desde la lista)</Badge>}
            </div>
          </Panel>

          <Panel title="Sedes" description="Dónde se vende y con qué precio.">
            {!locations && <Loading />}
            {locations && (
              <div className="space-y-3">
                <Toggle checked={everywhere} onChange={(v) => set("locations", v ? [] : locations.filter((l) => l.active).map((l) => ({ locationId: l.id, price: "" })))} label="En todas las sedes" />
                {!everywhere && locations.map((l) => {
                  const row = form.locations.find((x) => x.locationId === l.id);
                  return (
                    <div key={l.id} className="rounded-btn border border-line p-3">
                      <label className="flex items-center gap-2 text-sm font-semibold">
                        <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={Boolean(row)} onChange={(e) => set("locations", e.target.checked ? [...form.locations, { locationId: l.id, price: "" }] : form.locations.filter((x) => x.locationId !== l.id))} />
                        {l.name}{!l.active && <span className="font-normal text-muted">(inactiva)</span>}
                      </label>
                      {row && (
                        <input className="field mt-2 h-10" inputMode="numeric" pattern="\d*" placeholder={`Precio propio (general: ${formatCop(Number(form.price) || 0)})`} aria-label={`Precio en ${l.name}`} value={row.price}
                          onChange={(e) => set("locations", form.locations.map((x) => (x.locationId === l.id ? { ...x, price: e.target.value } : x)))} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <ErrorBox message={saveError} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving || uploading}>{saving ? "Guardando…" : isNew ? "Crear plato" : "Guardar cambios"}</button>
            {!isNew && <button type="button" onClick={remove} className="btn-ghost text-danger"><TrashIcon className="h-4 w-4" /> Borrar</button>}
          </div>
        </div>
      </form>
      {toast.node}
    </>
  );
}
