"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { cloneElement, useEffect, useId, useMemo, useRef, useState } from "react";
import { api, API_URL, errorMessage } from "@/lib/api";
import { cx, formatCop } from "@/lib/format";
import { useToast } from "@/components/store/toast";
import { CloseIcon, PlusIcon, TrashIcon, UploadIcon } from "@/components/icons";
import { ErrorBox, Panel } from "./ui";

type Img = { url: string; alt?: string | null; color?: string | null };
type Var = { id?: string; size: string; color: string; colorHex: string; stock: number; sku?: string };
type Tax = { id: string; name: string };

export type AdminProduct = {
  id: string; name: string; slug: string; description: string; details: string[]; gender: "HOMBRE" | "MUJER" | "UNISEX";
  categoryId: string; brandId: string; collectionId: string | null; price: number; compareAtPrice: number | null;
  isNew: boolean; isFeatured: boolean; status: "ACTIVE" | "DRAFT" | "ARCHIVED"; isDemo: boolean; images: Img[]; variants: Var[];
};

const SIZE_PRESETS: Record<string, string[]> = {
  Ropa: ["XS", "S", "M", "L", "XL"],
  Jeans: ["28", "30", "32", "34", "36"],
  Calzado: ["37", "38", "39", "40", "41", "42", "43"],
  "Talla única": ["ÚNICA"],
};

export function ProductForm({ initial }: { initial?: AdminProduct }) {
  const router = useRouter();
  const { notify } = useToast();
  const [tax, setTax] = useState<{ categories: Tax[]; brands: Tax[]; collections: Tax[] } | null>(null);
  const [f, setF] = useState(() => ({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    description: initial?.description ?? "",
    details: (initial?.details ?? []).join("\n"),
    gender: initial?.gender ?? "UNISEX",
    categoryId: initial?.categoryId ?? "",
    brandId: initial?.brandId ?? "",
    collectionId: initial?.collectionId ?? "",
    price: initial ? String(initial.price) : "",
    compareAtPrice: initial?.compareAtPrice ? String(initial.compareAtPrice) : "",
    isNew: initial?.isNew ?? true,
    isFeatured: initial?.isFeatured ?? false,
    status: initial?.status ?? "DRAFT",
  }));
  const [images, setImages] = useState<Img[]>(initial?.images.map(({ url, alt, color }) => ({ url, alt, color })) ?? []);
  const [variants, setVariants] = useState<Var[]>(initial?.variants.map(({ id, size, color, colorHex, stock, sku }) => ({ id, size, color, colorHex, stock, sku })) ?? []);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api<Tax[]>("/admin/taxonomy/categorias"), api<Tax[]>("/admin/taxonomy/marcas"), api<Tax[]>("/admin/taxonomy/colecciones")])
      .then(([categories, brands, collections]) => setTax({ categories, brands, collections }))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const totalStock = variants.reduce((n, v) => n + (Number(v.stock) || 0), 0);
  const colors = useMemo(() => [...new Set(variants.map((v) => v.color).filter(Boolean))], [variants]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const price = Number(f.price);
    const compare = f.compareAtPrice ? Number(f.compareAtPrice) : null;
    if (!images.length) return setError("Agrega al menos una imagen.");
    if (!variants.length) return setError("Agrega al menos una talla y color.");
    if (compare && compare <= price) return setError("El precio anterior debe ser mayor que el precio de venta.");
    setSaving(true);
    try {
      const body = {
        name: f.name,
        ...(f.slug ? { slug: f.slug } : {}),
        description: f.description,
        details: f.details.split("\n").map((d) => d.trim()).filter(Boolean),
        gender: f.gender,
        categoryId: f.categoryId,
        brandId: f.brandId,
        collectionId: f.collectionId || null,
        price,
        compareAtPrice: compare,
        isNew: f.isNew,
        isFeatured: f.isFeatured,
        status: f.status,
        images: images.map((i) => ({ url: i.url, alt: i.alt || undefined, color: i.color || undefined })),
        variants: variants.map((v) => ({ ...(v.id ? { id: v.id } : {}), size: v.size.trim(), color: v.color.trim(), colorHex: v.colorHex, stock: Number(v.stock) || 0, ...(v.sku ? { sku: v.sku } : {}) })),
      };
      const saved = initial
        ? await api<{ id: string }>(`/admin/products/${initial.id}`, { method: "PUT", json: body })
        : await api<{ id: string }>("/admin/products", { method: "POST", json: body });
      notify(initial ? "Producto actualizado" : "Producto creado");
      if (!initial) router.replace(`/admin/productos/${saved.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!initial || !window.confirm("¿Eliminar este producto? Si tiene pedidos se archivará en lugar de borrarse.")) return;
    try {
      const r = await api<{ archived?: boolean }>(`/admin/products/${initial.id}`, { method: "DELETE" });
      notify(r.archived ? "El producto tenía pedidos: quedó archivado" : "Producto eliminado");
      router.replace("/admin/productos");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <ErrorBox message={error} />
        <Panel title="Información">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre" className="sm:col-span-2">
              <input required minLength={2} maxLength={120} value={f.name} onChange={(e) => set("name", e.target.value)} className="field" />
            </Field>
            <Field label="Slug (URL)" hint="Opcional: se genera desde el nombre.">
              <input value={f.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} pattern="[a-z0-9-]{2,80}" className="field" />
            </Field>
            <Field label="Género">
              <select value={f.gender} onChange={(e) => set("gender", e.target.value as typeof f.gender)} className="field">
                <option value="MUJER">Mujer</option>
                <option value="HOMBRE">Hombre</option>
                <option value="UNISEX">Unisex</option>
              </select>
            </Field>
            <Field label="Descripción" className="sm:col-span-2">
              <textarea required minLength={10} maxLength={5000} rows={5} value={f.description} onChange={(e) => set("description", e.target.value)} className="field-area" />
            </Field>
            <Field label="Detalles (uno por línea)" hint="Composición, cuidado, ajuste…" className="sm:col-span-2">
              <textarea rows={4} value={f.details} onChange={(e) => set("details", e.target.value)} className="field-area" />
            </Field>
          </div>
        </Panel>

        <Images images={images} setImages={setImages} colors={colors} onError={setError} />

        <Variants variants={variants} setVariants={setVariants} />
      </div>

      <div className="space-y-6">
        <Panel title="Publicación">
          <div className="space-y-4">
            <Field label="Estado">
              <select value={f.status} onChange={(e) => set("status", e.target.value as typeof f.status)} className="field">
                <option value="ACTIVE">Publicado</option>
                <option value="DRAFT">Borrador (oculto)</option>
                <option value="ARCHIVED">Archivado</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isNew} onChange={(e) => set("isNew", e.target.checked)} /> Marcar como novedad</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} /> Destacar en inicio</label>
          </div>
        </Panel>
        <Panel title="Precio (COP)">
          <div className="space-y-4">
            <Field label="Precio de venta">
              <input required type="number" min={1000} step={100} value={f.price} onChange={(e) => set("price", e.target.value)} className="field" />
            </Field>
            <Field label="Precio anterior" hint="Opcional. Si es mayor, el producto aparece en ofertas.">
              <input type="number" min={1000} step={100} value={f.compareAtPrice} onChange={(e) => set("compareAtPrice", e.target.value)} className="field" />
            </Field>
            {f.price && <p className="text-xs text-mute">Se mostrará como {formatCop(Number(f.price))}</p>}
          </div>
        </Panel>
        <Panel title="Organización">
          <div className="space-y-4">
            <Field label="Categoría">
              <select required value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)} className="field">
                <option value="">Selecciona…</option>
                {tax?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Marca">
              <select required value={f.brandId} onChange={(e) => set("brandId", e.target.value)} className="field">
                <option value="">Selecciona…</option>
                {tax?.brands.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Colección">
              <select value={f.collectionId} onChange={(e) => set("collectionId", e.target.value)} className="field">
                <option value="">Ninguna</option>
                {tax?.collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>
        </Panel>
        <div className="sticky bottom-4 space-y-2 border border-line bg-white p-4">
          <p className="text-xs text-mute">{variants.length} variantes · {totalStock} unidades en stock</p>
          <button disabled={saving} className="btn-primary w-full">{saving ? "Guardando…" : initial ? "Guardar cambios" : "Crear producto"}</button>
          {initial && (
            <div className="flex gap-2">
              {initial.status === "ACTIVE" && <a href={`/producto/${initial.slug}`} target="_blank" className="btn-outline btn-sm flex-1">Ver en tienda</a>}
              <button type="button" onClick={remove} className="btn-outline btn-sm flex-1 text-sale">Eliminar</button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

/** Etiqueta enlazada por id (no envolvente): el lector de pantalla anuncia solo el nombre del campo. */
function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactElement<{ id?: string; "aria-describedby"?: string }> }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={cx("block", className)}>
      <label htmlFor={id} className="label">{label}</label>
      {cloneElement(children, { id, "aria-describedby": hintId })}
      {hint && <span id={hintId} className="mt-1 block text-xs text-mute">{hint}</span>}
    </div>
  );
}

async function uploadFile(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  return (await api<{ url: string }>("/admin/uploads", { method: "POST", body: fd })).url;
}

function Images({ images, setImages, colors, onError }: { images: Img[]; setImages: (fn: (i: Img[]) => Img[]) => void; colors: string[]; onError: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files).slice(0, 12 - images.length)) {
        const u = await uploadFile(file);
        setImages((list) => [...list, { url: u }]);
      }
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const addUrl = () => {
    if (!/^https:\/\//.test(url)) return onError("La URL debe empezar por https://");
    setImages((list) => [...list, { url }]);
    setUrl("");
  };

  const move = (i: number, d: number) =>
    setImages((list) => {
      const next = [...list];
      const j = i + d;
      if (j < 0 || j >= next.length) return list;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <Panel title={`Fotos (${images.length}/12)`}>
      {images.length > 0 && (
        <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((img, i) => (
            <li key={img.url + i} className="border border-line">
              <div className="relative aspect-[4/5] bg-bone">
                <Image src={img.url} alt={img.alt ?? ""} fill sizes="200px" className="object-cover" unoptimized={img.url.startsWith(API_URL)} />
                {i === 0 && <span className="badge absolute top-1.5 left-1.5 bg-ink text-paper">Principal</span>}
                <button type="button" onClick={() => setImages((l) => l.filter((_, k) => k !== i))} aria-label="Quitar foto" className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center bg-white/90 hover:bg-white">
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 p-2">
                <input value={img.alt ?? ""} onChange={(e) => setImages((l) => l.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)))} placeholder="Texto alternativo" className="field h-8 text-xs" />
                {colors.length > 1 && (
                  <select value={img.color ?? ""} onChange={(e) => setImages((l) => l.map((x, k) => (k === i ? { ...x, color: e.target.value } : x)))} className="field h-8 text-xs" aria-label="Color de la foto">
                    <option value="">Todos los colores</option>
                    {colors.map((c) => <option key={c}>{c}</option>)}
                  </select>
                )}
                <div className="flex justify-between text-xs">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 text-mute hover:text-ink disabled:opacity-30">← Antes</button>
                  <button type="button" disabled={i === images.length - 1} onClick={() => move(i, 1)} className="px-1 text-mute hover:text-ink disabled:opacity-30">Después →</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" disabled={busy || images.length >= 12} onClick={() => input.current?.click()} className="btn-outline btn-sm h-10 gap-2">
          <UploadIcon className="h-4 w-4" /> {busy ? "Subiendo…" : "Subir fotos"}
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        <div className="flex flex-1 gap-2">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="…o pega una URL https de imagen" className="field h-10" />
          <button type="button" onClick={addUrl} disabled={!url} className="btn-outline btn-sm h-10">Añadir</button>
        </div>
      </div>
      <p className="mt-2 text-xs text-mute">JPG, PNG o WebP de hasta 5 MB. Recomendado: vertical 4:5, mínimo 1200 px de alto. La primera foto es la principal.</p>
    </Panel>
  );
}

function Variants({ variants, setVariants }: { variants: Var[]; setVariants: (fn: (v: Var[]) => Var[]) => void }) {
  const [color, setColor] = useState("");
  const [hex, setHex] = useState("#0a0a0b");
  const [sizes, setSizes] = useState("S, M, L");
  const [stock, setStock] = useState("5");

  const generate = () => {
    const list = sizes.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (!color.trim() || !list.length) return;
    setVariants((v) => {
      const next = [...v];
      for (const size of list) {
        if (!next.some((x) => x.size === size && x.color.toLowerCase() === color.trim().toLowerCase())) {
          next.push({ size, color: color.trim(), colorHex: hex, stock: Number(stock) || 0 });
        }
      }
      return next;
    });
    setColor("");
  };

  const update = (i: number, patch: Partial<Var>) => setVariants((v) => v.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  return (
    <Panel title="Tallas, colores e inventario">
      <div className="mb-5 grid gap-3 border border-dashed border-line bg-bone/40 p-4 sm:grid-cols-[1fr_auto_1.3fr_90px_auto] sm:items-end">
        <Field label="Color"><input value={color} onChange={(e) => setColor(e.target.value)} placeholder="Ej: Negro" className="field h-10" /></Field>
        <Field label="Tono"><input type="color" value={hex} onChange={(e) => setHex(e.target.value)} className="h-10 w-14 cursor-pointer border border-line bg-white p-1" /></Field>
        <Field label="Tallas (separadas por coma)">
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} className="field h-10" />
        </Field>
        <Field label="Stock c/u"><input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} className="field h-10" /></Field>
        <button type="button" onClick={generate} className="btn-primary btn-sm h-10 gap-1.5"><PlusIcon className="h-4 w-4" /> Agregar</button>
        <div className="flex flex-wrap gap-1.5 sm:col-span-5">
          <span className="text-xs text-mute">Tallas rápidas:</span>
          {Object.entries(SIZE_PRESETS).map(([k, v]) => (
            <button key={k} type="button" onClick={() => setSizes(v.join(", "))} className="text-xs underline-offset-2 hover:underline">{k}</button>
          ))}
        </div>
      </div>
      {variants.length === 0 ? (
        <p className="text-sm text-mute">Aún no hay variantes. Agrega un color con sus tallas.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-[10px] font-semibold uppercase tracking-[0.16em] text-mute">
              <tr><th className="pb-2">Color</th><th className="pb-2">Talla</th><th className="pb-2">SKU</th><th className="pb-2">Stock</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {variants.map((v, i) => (
                <tr key={(v.id ?? "") + v.size + v.color + i}>
                  <td className="py-2 pr-2">
                    <span className="flex items-center gap-2">
                      <input type="color" value={v.colorHex} onChange={(e) => update(i, { colorHex: e.target.value })} aria-label="Tono" className="h-7 w-7 cursor-pointer border border-line p-0.5" />
                      <input value={v.color} onChange={(e) => update(i, { color: e.target.value })} aria-label="Color" className="field h-8 w-28 text-xs" />
                    </span>
                  </td>
                  <td className="py-2 pr-2"><input value={v.size} onChange={(e) => update(i, { size: e.target.value.toUpperCase() })} aria-label="Talla" className="field h-8 w-20 text-xs" /></td>
                  <td className="py-2 pr-2"><input value={v.sku ?? ""} onChange={(e) => update(i, { sku: e.target.value.toUpperCase() })} placeholder="Automático" aria-label="SKU" className="field h-8 w-44 font-mono text-[11px]" /></td>
                  <td className="py-2 pr-2"><input type="number" min={0} value={v.stock} onChange={(e) => update(i, { stock: Number(e.target.value) })} aria-label="Stock" className={cx("field h-8 w-20 text-xs", Number(v.stock) === 0 && "text-sale")} /></td>
                  <td className="py-2 text-right">
                    <button type="button" onClick={() => setVariants((l) => l.filter((_, k) => k !== i))} aria-label="Quitar variante" className="p-1.5 text-mute hover:text-sale"><TrashIcon className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
