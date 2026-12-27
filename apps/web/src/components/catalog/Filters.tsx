"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Facets } from "@/lib/types";
import { cx, formatCop } from "@/lib/format";
import { SORT_OPTIONS } from "@/lib/site";
import { CheckIcon, ChevronDown, CloseIcon, FilterIcon, StarIcon } from "../icons";

const GENDERS = [
  { value: "mujer", label: "Mujer" },
  { value: "hombre", label: "Hombre" },
  { value: "unisex", label: "Unisex" },
];
const TAGS = [
  { value: "nuevo", label: "Nuevo" },
  { value: "oferta", label: "En oferta" },
  { value: "destacado", label: "Destacado" },
];
const PRICES = [
  { label: "Hasta $100.000", min: undefined, max: 100000 },
  { label: "$100.000 – $200.000", min: 100000, max: 200000 },
  { label: "$200.000 – $400.000", min: 200000, max: 400000 },
  { label: "Más de $400.000", min: 400000, max: undefined },
];

function useQueryState() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const list = (k: string) => (params.get(k) ?? "").split(",").filter(Boolean);
  const push = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(params.toString());
    mut(p);
    p.delete("pagina");
    start(() => router.push(`${pathname}?${p.toString()}`, { scroll: false }));
  };
  const toggle = (k: string, v: string, multi = true) =>
    push((p) => {
      const cur = multi ? list(k) : [];
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
      if (!multi && params.get(k) === v) p.delete(k);
      else if (next.length) p.set(k, next.join(","));
      else p.delete(k);
    });
  return { params, list, push, toggle, pending };
}

function Group({ title, children, open: initial = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="border-b border-line py-5">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-[0.2em]" aria-expanded={open}>
        {title}
        <ChevronDown className={cx("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="mt-4">{children}</div>}
    </div>
  );
}

function Check({ on, label, count, onClick }: { on: boolean; label: React.ReactNode; count?: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-3 py-1.5 text-left text-sm" role="checkbox" aria-checked={on}>
      <span className={cx("flex h-4 w-4 shrink-0 items-center justify-center border transition-colors", on ? "border-ink bg-ink text-paper" : "border-steel-400 group-hover:border-ink")}>
        {on && <CheckIcon className="h-3 w-3" strokeWidth={2.5} />}
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-mute">{count}</span>}
    </button>
  );
}

function FilterPanel({ facets }: { facets: Facets }) {
  const { params, list, toggle, push } = useQueryState();
  const min = params.get("min");
  const max = params.get("max");
  const [customMin, setCustomMin] = useState(min ?? "");
  const [customMax, setCustomMax] = useState(max ?? "");
  useEffect(() => {
    setCustomMin(min ?? "");
    setCustomMax(max ?? "");
  }, [min, max]);

  return (
    <div>
      <Group title="Género">
        {GENDERS.map((g) => (
          <Check key={g.value} on={list("genero").includes(g.value)} label={g.label} onClick={() => toggle("genero", g.value)} />
        ))}
      </Group>
      <Group title="Categoría">
        {facets.categories.map((c) => (
          <Check key={c.slug} on={list("categoria").includes(c.slug)} label={c.name} count={c.count} onClick={() => toggle("categoria", c.slug)} />
        ))}
      </Group>
      <Group title="Talla">
        <div className="flex flex-wrap gap-2">
          {facets.sizes.map((s) => {
            const on = list("talla").includes(s);
            return (
              <button key={s} onClick={() => toggle("talla", s)} aria-pressed={on} className={cx("chip min-w-11 justify-center", on && "chip-on")}>
                {s}
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Color">
        <div className="grid grid-cols-2 gap-x-3">
          {facets.colors.map((c) => (
            <Check
              key={c.name}
              on={list("color").includes(c.name)}
              onClick={() => toggle("color", c.name)}
              label={
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: c.hex }} />
                  {c.name}
                </span>
              }
            />
          ))}
        </div>
      </Group>
      <Group title="Precio">
        {PRICES.map((p) => {
          const on = String(p.min ?? "") === (min ?? "") && String(p.max ?? "") === (max ?? "");
          return (
            <Check
              key={p.label}
              on={on}
              label={p.label}
              onClick={() =>
                push((q) => {
                  if (on) {
                    q.delete("min");
                    q.delete("max");
                    return;
                  }
                  if (p.min) q.set("min", String(p.min));
                  else q.delete("min");
                  if (p.max) q.set("max", String(p.max));
                  else q.delete("max");
                })
              }
            />
          );
        })}
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            push((q) => {
              const a = Number(customMin.replace(/\D/g, ""));
              const b = Number(customMax.replace(/\D/g, ""));
              if (a) q.set("min", String(a));
              else q.delete("min");
              if (b) q.set("max", String(b));
              else q.delete("max");
            });
          }}
        >
          <input value={customMin} onChange={(e) => setCustomMin(e.target.value)} inputMode="numeric" placeholder={formatCop(facets.price.min)} className="field h-9 px-2 text-xs" aria-label="Precio mínimo" />
          <span className="text-mute">–</span>
          <input value={customMax} onChange={(e) => setCustomMax(e.target.value)} inputMode="numeric" placeholder={formatCop(facets.price.max)} className="field h-9 px-2 text-xs" aria-label="Precio máximo" />
          <button className="btn-primary btn-sm px-3">Ir</button>
        </form>
      </Group>
      <Group title="Marca" open={false}>
        {facets.brands.map((b) => (
          <Check key={b.slug} on={list("marca").includes(b.slug)} label={b.name} count={b.count} onClick={() => toggle("marca", b.slug)} />
        ))}
      </Group>
      <Group title="Disponibilidad" open={false}>
        <Check on={params.get("disponible") === "true"} label="Solo con stock" onClick={() => push((q) => (q.get("disponible") ? q.delete("disponible") : q.set("disponible", "true")))} />
      </Group>
      <Group title="Valoración" open={false}>
        {[4, 3].map((r) => (
          <Check
            key={r}
            on={params.get("valoracion") === String(r)}
            onClick={() => toggle("valoracion", String(r), false)}
            label={
              <span className="flex items-center gap-1">
                {r}
                <StarIcon className="h-3.5 w-3.5" /> o más
              </span>
            }
          />
        ))}
      </Group>
      <Group title="Etiqueta" open={false}>
        {TAGS.map((t) => (
          <Check key={t.value} on={params.get("etiqueta") === t.value} label={t.label} onClick={() => toggle("etiqueta", t.value, false)} />
        ))}
      </Group>
    </div>
  );
}

const LABELS: Record<string, string> = { genero: "", categoria: "", talla: "Talla", color: "", marca: "", etiqueta: "", disponible: "Con stock", valoracion: "★", q: "Búsqueda" };

export function CatalogToolbar({ facets, total }: { facets: Facets; total: number }) {
  const { params, push, pending } = useQueryState();
  const [drawer, setDrawer] = useState(false);
  const active: { key: string; value: string; label: string }[] = [];
  params.forEach((v, k) => {
    if (!(k in LABELS)) return;
    for (const x of v.split(",").filter(Boolean)) {
      const name =
        k === "categoria" ? facets.categories.find((c) => c.slug === x)?.name : k === "marca" ? facets.brands.find((b) => b.slug === x)?.name : k === "disponible" ? "Con stock" : k === "valoracion" ? `${x}★ o más` : k === "q" ? `“${x}”` : x.charAt(0).toUpperCase() + x.slice(1);
      active.push({ key: k, value: x, label: `${k === "talla" ? "Talla " : ""}${name ?? x}` });
    }
  });
  if (params.get("min") || params.get("max")) active.push({ key: "precio", value: "", label: `${params.get("min") ? formatCop(Number(params.get("min"))) : "$0"} – ${params.get("max") ? formatCop(Number(params.get("max"))) : "más"}` });

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
  }, [drawer]);

  return (
    <>
      <div className="sticky top-16 z-30 -mx-4 flex items-center justify-between gap-3 border-y border-line bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:top-[72px] lg:mx-0 lg:px-0">
        <div className="flex items-center gap-3">
          <button onClick={() => setDrawer(true)} className="chip lg:hidden">
            <FilterIcon className="h-4 w-4" /> Filtros {active.length > 0 && `(${active.length})`}
          </button>
          <p className="text-xs text-mute" aria-live="polite">
            {pending ? "Actualizando…" : `${total} ${total === 1 ? "producto" : "productos"}`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <span className="hidden text-mute sm:inline">Ordenar por</span>
          <select
            value={params.get("orden") ?? "relevancia"}
            onChange={(e) => push((q) => (e.target.value === "relevancia" ? q.delete("orden") : q.set("orden", e.target.value)))}
            className="h-9 border border-line bg-white px-2 text-xs font-medium focus:border-ink focus:outline-none"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {active.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {active.map((a) => (
            <button
              key={a.key + a.value}
              onClick={() =>
                push((q) => {
                  if (a.key === "precio") {
                    q.delete("min");
                    q.delete("max");
                    return;
                  }
                  const rest = (q.get(a.key) ?? "").split(",").filter((x) => x && x !== a.value);
                  if (rest.length) q.set(a.key, rest.join(","));
                  else q.delete(a.key);
                })
              }
              className="chip chip-on"
            >
              {a.label} <CloseIcon className="h-3 w-3" />
            </button>
          ))}
          <button
            onClick={() =>
              push((q) => {
                for (const k of [...q.keys()]) if (k !== "orden") q.delete(k);
              })
            }
            className="ml-1 text-xs underline underline-offset-4"
          >
            Limpiar todo
          </button>
        </div>
      )}
      {drawer && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filtros">
          <div className="absolute inset-0 bg-ink/40 animate-fade-in" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-paper animate-slide-in-left">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <p className="text-sm font-semibold uppercase tracking-[0.2em]">Filtros</p>
              <button onClick={() => setDrawer(false)} aria-label="Cerrar filtros">
                <CloseIcon />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5">
              <FilterPanel facets={facets} />
            </div>
            <div className="border-t border-line p-4">
              <button onClick={() => setDrawer(false)} className="btn-primary w-full">
                Ver {total} productos
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function FilterSidebar({ facets }: { facets: Facets }) {
  return (
    <aside className="hidden lg:block" aria-label="Filtros">
      <div className="sticky top-[140px] max-h-[calc(100vh-160px)] overflow-y-auto pr-4 [scrollbar-width:thin]">
        <FilterPanel facets={facets} />
      </div>
    </aside>
  );
}
