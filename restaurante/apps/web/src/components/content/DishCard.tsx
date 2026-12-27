import Image from "next/image";
import Link from "next/link";
import { DishTag } from "@/components/ui/DishTag";
import type { Dictionary } from "@/i18n/dictionaries";
import { TAG_KEYS, type DishCard as Dish } from "@/lib/content";
import { cx, formatCop } from "@/lib/format";

/** Plato destacado en el inicio (más pedidos y vistazo al menú). Lleva a la carta. */
export function DishCard({ dish, t, href, compact }: { dish: Dish; t: Dictionary; href: string; compact?: boolean }) {
  const tags = dish.tags.filter((tag) => tag !== "MAS_PEDIDO" || !compact).slice(0, 2);
  if (compact) {
    return (
      <Link href={href} className="group flex items-start justify-between gap-4 border-b border-line py-4 last:border-0">
        <span>
          <span className="block font-semibold group-hover:text-primary">{dish.name}</span>
          <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-muted">{dish.description}</span>
        </span>
        <span className="shrink-0 font-semibold tabular-nums">{formatCop(dish.price)}</span>
      </Link>
    );
  }
  return (
    <Link href={href} className="group card flex flex-col overflow-hidden">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
        {dish.image && <Image src={dish.image} alt={dish.name} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <DishTag key={tag} tag={TAG_KEYS[tag]} label={t.tags[TAG_KEYS[tag]]} onPhoto />
          ))}
          {dish.soldOut && <DishTag tag="soldOut" label={t.tags.soldOut} onPhoto />}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{dish.category.name}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h3 className={cx("text-lg font-semibold leading-snug group-hover:text-primary")}>{dish.name}</h3>
          <span className="shrink-0 font-semibold tabular-nums">{formatCop(dish.price)}</span>
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{dish.description}</p>
      </div>
    </Link>
  );
}
