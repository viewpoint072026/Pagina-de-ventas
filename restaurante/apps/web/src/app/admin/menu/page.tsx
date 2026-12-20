"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, Badge, ErrorBox, Loading, useAdminData, useDebounced, useToast } from "@/components/admin/ui";
import { ExternalIcon, FlameIcon, HeartIcon, PlusIcon, SearchIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop } from "@/lib/format";
import type { DishTagCode } from "@/lib/menu";
import { bogotaClock, MenuTabs, TAG_LABELS, type AdminCategory } from "./shared";

type DishRow = {
  id: string; slug: string; name: string; nameEn: string | null; price: number; image: string | null; tags: DishTagCode[];
  active: boolean; isDishOfMonth: boolean; soldOut: boolean; soldOutUntil: string | null; soldCount: number; isDemo: boolean;
  categoryId: string; category: { name: string }; _count: { locations: number; modifierGroups: number };
};

export default function AdminMenu() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const query = useDebounced(q);
  const params = new URLSearchParams({ ...(query && { q: query }), ...(category && { category }), ...(status && { status }) });
  const { data, error, setData } = useAdminData<DishRow[]>(`/admin/menu/dishes?${params}`);
  const { data: categories } = useAdminData<AdminCategory[]>("/admin/menu/categories");
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function patch(d: DishRow, body: { active?: boolean; soldOut?: boolean; isDishOfMonth?: boolean }, msg: string) {
    setBusy(d.id);
    setActionError(null);
    try {
      const r = await api<{ active: boolean; soldOut: boolean; soldOutUntil: string | null; isDishOfMonth: boolean }>(`/admin/menu/dishes/${d.id}/status`, { method: "PATCH", json: body });
      setData((list) =>
        list?.map((x) =>
          x.id === d.id
            ? { ...x, active: r.active, soldOut: r.soldOut, soldOutUntil: r.soldOut ? r.soldOutUntil : null, isDishOfMonth: r.isDishOfMonth }
            : body.isDishOfMonth ? { ...x, isDishOfMonth: false } : x,
        ) ?? list,
      );
      toast.show(msg);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const groups = new Map<string, DishRow[]>();
  for (const d of data ?? []) groups.set(d.category.name, [...(groups.get(d.category.name) ?? []), d]);
  const soldOutCount = data?.filter((d) => d.soldOut).length ?? 0;

  return (
    <>
      <AdminTitle
        title="Menú"
        subtitle="Platos, precios, fotos, disponibilidad por sede y «agotado hoy». Los cambios se ven en el sitio en máximo un minuto."
        actions={
          <>
            <a href="/menu" target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm"><ExternalIcon className="h-4 w-4" /> Ver la carta</a>
            <Link href="/admin/menu/platos/nuevo" className="btn-primary btn-sm"><PlusIcon className="h-4 w-4" /> Nuevo plato</Link>
          </>
        }
      />
      <MenuTabs />

      <div className="mb-6 flex flex-wrap gap-3">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Buscar platos</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre…" className="field pl-9" />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="field w-auto" aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="field w-auto" aria-label="Estado">
          <option value="">Todos los estados</option>
          <option value="active">Visibles</option>
          <option value="inactive">Ocultos</option>
          <option value="soldOut">Agotados hoy</option>
        </select>
      </div>

      <ErrorBox message={error || actionError} />
      {!data && !error && <Loading />}
      {data && (
        <>
          <p className="mb-4 text-sm text-muted">
            {data.length} {data.length === 1 ? "plato" : "platos"}
            {soldOutCount > 0 && <> · <span className="text-danger">{soldOutCount} agotado{soldOutCount === 1 ? "" : "s"} hoy</span></>}
          </p>
          {data.length === 0 && <p className="card p-8 text-center text-muted">No hay platos con esos filtros.</p>}
          <div className="space-y-8">
            {[...groups].map(([name, dishes]) => (
              <section key={name}>
                <h2 className="mb-2 text-[13px] font-semibold tracking-[0.12em] text-muted uppercase">{name}</h2>
                <ul className="card divide-y divide-line">
                  {dishes.map((d) => (
                    <li key={d.id} className={cx("flex flex-wrap items-center gap-4 px-4 py-3", !d.active && "bg-surface-2/50")}>
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-btn bg-surface-2">
                        {d.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={d.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <FlameIcon className="m-auto mt-4 h-6 w-6 text-muted/50" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <Link href={`/admin/menu/platos/${d.id}`} className="font-semibold hover:text-primary">{d.name}</Link>
                          {d.isDishOfMonth && <Badge tone="primary">Plato del mes</Badge>}
                          {!d.active && <Badge>Oculto</Badge>}
                          {d.soldOut && <Badge tone="danger">Agotado hasta las {bogotaClock(d.soldOutUntil!)}</Badge>}
                          {d.isDemo && <Badge tone="warn">Demo</Badge>}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] text-muted">
                          {formatCop(d.price)}
                          {d.tags.length > 0 && <> · {d.tags.map((t) => TAG_LABELS[t]).join(", ")}</>}
                          {d._count.locations > 0 && <> · solo en {d._count.locations} sede{d._count.locations === 1 ? "" : "s"}</>}
                          {d._count.modifierGroups > 0 && <> · {d._count.modifierGroups} grupo{d._count.modifierGroups === 1 ? "" : "s"} de opciones</>}
                          {" · "}{d.soldCount} vendidos
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy === d.id}
                          onClick={() => patch(d, { soldOut: !d.soldOut }, d.soldOut ? `${d.name} volvió a la venta` : `${d.name} quedó agotado hasta mañana`)}
                          className={cx("btn-sm", d.soldOut ? "btn-primary" : "btn-outline")}
                        >
                          {d.soldOut ? "Volver a vender" : "Agotado hoy"}
                        </button>
                        <button
                          type="button"
                          disabled={busy === d.id}
                          onClick={() => patch(d, { active: !d.active }, d.active ? `${d.name} ya no aparece en la carta` : `${d.name} aparece en la carta`)}
                          className="btn-ghost btn-sm"
                        >
                          {d.active ? "Ocultar" : "Mostrar"}
                        </button>
                        {!d.isDishOfMonth && (
                          <button type="button" disabled={busy === d.id} onClick={() => patch(d, { isDishOfMonth: true }, `${d.name} es el nuevo plato del mes`)} className="btn-ghost btn-sm" title="Destacar como plato del mes">
                            <HeartIcon className="h-4 w-4" /> <span className="sr-only">Plato del mes</span>
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
      {toast.node}
    </>
  );
}
