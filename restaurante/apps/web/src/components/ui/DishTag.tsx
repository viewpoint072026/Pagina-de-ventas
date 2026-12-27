import { cx } from "@/lib/format";
import type { Dictionary } from "@/i18n/dictionaries";
import { FlameIcon, LeafIcon } from "../icons";

export type DishTagKey = keyof Dictionary["tags"];

const STYLES: Record<DishTagKey, string> = {
  vegetarian: "bg-oliva/15 text-fg",
  vegan: "bg-oliva text-crema",
  glutenFree: "bg-oro/20 text-fg",
  spicy: "bg-danger/10 text-danger",
  new: "bg-primary text-on-primary",
  popular: "bg-fg text-bg",
  soldOut: "bg-surface-2 text-muted line-through",
};

/** Sobre una foto, los fondos translúcidos no se leen: van sobre el color de las tarjetas. */
const ON_PHOTO: Partial<Record<DishTagKey, string>> = {
  vegetarian: "bg-surface text-fg",
  glutenFree: "bg-surface text-fg",
  spicy: "bg-surface text-danger",
};

/** Etiqueta de plato (dieta, picante, nuevo, más pedido, agotado). */
export function DishTag({ tag, label, className, onPhoto }: { tag: DishTagKey; label: string; className?: string; onPhoto?: boolean }) {
  return (
    <span className={cx("tag", (onPhoto && ON_PHOTO[tag]) || STYLES[tag], className)}>
      {(tag === "vegetarian" || tag === "vegan") && <LeafIcon className="h-3 w-3" strokeWidth={2} />}
      {tag === "spicy" && <FlameIcon className="h-3 w-3" strokeWidth={2} />}
      {label}
    </span>
  );
}
