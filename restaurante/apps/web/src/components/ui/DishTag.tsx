import { cx } from "@/lib/format";
import type { Dictionary } from "@/i18n/dictionaries";
import { FlameIcon, LeafIcon } from "../icons";

export type DishTagKey = keyof Dictionary["tags"];

const STYLES: Record<DishTagKey, string> = {
  vegetarian: "bg-oliva/15 text-accent",
  vegan: "bg-oliva text-crema",
  glutenFree: "bg-oro/20 text-fg",
  spicy: "bg-danger/10 text-danger",
  new: "bg-primary text-on-primary",
  popular: "bg-fg text-bg",
  soldOut: "bg-surface-2 text-muted line-through",
};

/** Etiqueta de plato (dieta, picante, nuevo, más pedido, agotado). */
export function DishTag({ tag, label, className }: { tag: DishTagKey; label: string; className?: string }) {
  return (
    <span className={cx("tag", STYLES[tag], className)}>
      {(tag === "vegetarian" || tag === "vegan") && <LeafIcon className="h-3 w-3" strokeWidth={2} />}
      {tag === "spicy" && <FlameIcon className="h-3 w-3" strokeWidth={2} />}
      {label}
    </span>
  );
}
