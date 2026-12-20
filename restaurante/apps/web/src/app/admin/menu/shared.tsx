"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/format";
import type { AllergenCode, DishTagCode, MealService } from "@/lib/menu";

export const TAG_LABELS: Record<DishTagCode, string> = {
  VEGETARIANO: "Vegetariano",
  VEGANO: "Vegano",
  SIN_GLUTEN: "Sin gluten",
  PICANTE: "Picante",
  NUEVO: "Nuevo",
  MAS_PEDIDO: "Más pedido",
};

export const ALLERGEN_LABELS: Record<AllergenCode, string> = {
  GLUTEN: "Gluten",
  LACTEOS: "Lácteos",
  HUEVO: "Huevo",
  FRUTOS_SECOS: "Frutos secos",
  MANI: "Maní",
  SOYA: "Soya",
  PESCADO: "Pescado",
  MARISCOS: "Mariscos",
  AJONJOLI: "Ajonjolí",
  MOSTAZA: "Mostaza",
  APIO: "Apio",
  SULFITOS: "Sulfitos",
};

export const SERVICE_LABELS: Record<MealService, string> = { CAFE: "Café (mañana)", ALMUERZO: "Almuerzo", CENA: "Cena" };

export type AdminCategory = {
  id: string; slug: string; name: string; nameEn: string | null; description: string | null; descriptionEn: string | null;
  image: string | null; services: MealService[]; sortOrder: number; active: boolean; isDemo: boolean; _count: { dishes: number };
};

export type AdminLocationLite = { id: string; slug: string; name: string; city: string; active: boolean; isMain: boolean };

const TABS = [
  { href: "/admin/menu", label: "Platos" },
  { href: "/admin/menu/categorias", label: "Categorías" },
  { href: "/admin/menu/degustacion", label: "Degustación" },
  { href: "/admin/menu/qr", label: "Códigos QR" },
];

/** Pestañas de la sección Menú del panel. */
export function MenuTabs() {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Secciones del menú" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map((t) => {
        const on = t.href === "/admin/menu" ? pathname === t.href || pathname.startsWith("/admin/menu/platos") : pathname.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold", on ? "border-primary text-fg" : "border-transparent text-muted hover:text-fg")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Casillas para elegir varios valores de una lista (etiquetas, alérgenos, horarios). */
export function CheckGroup<T extends string>({ options, value, onChange, labels }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; labels: Record<T, string> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <label key={o} className={cx("inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors", on ? "border-fg bg-fg text-bg" : "border-line bg-surface hover:border-fg/40")}>
            <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])} />
            {labels[o]}
          </label>
        );
      })}
    </div>
  );
}

/** Hora de Bogotá corta («5:00 a. m.») para mostrar hasta cuándo un plato está agotado. */
export const bogotaClock = (iso: string) => new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
