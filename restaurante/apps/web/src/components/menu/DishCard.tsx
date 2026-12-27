"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { fill } from "@/i18n/dictionaries";
import { cx, formatCop } from "@/lib/format";
import { priceAt, TAG_KEY, type MenuDish } from "@/lib/menu";
import { FavoriteButton } from "../account/FavoriteButton";
import { DishTag } from "../ui/DishTag";
import { HeartIcon } from "../icons";
import { DishImage } from "./DishImage";

type Dish = Omit<MenuDish, "hasOptions" | "popular"> & { hasOptions?: boolean; popular?: boolean };

/** Etiquetas visibles de un plato: agotado primero, luego dieta y novedades («Más pedido» va como corazón). */
export function DishTags({ dish, className }: { dish: Pick<Dish, "tags" | "soldOut">; className?: string }) {
  const { t } = useI18n();
  const tags = dish.tags.filter((x) => x !== "MAS_PEDIDO");
  if (!tags.length && !dish.soldOut) return null;
  return (
    <div className={cx("flex flex-wrap gap-1.5", className)}>
      {dish.soldOut && <DishTag tag="soldOut" label={t.tags.soldOut} />}
      {tags.map((x) => (
        <DishTag key={x} tag={TAG_KEY[x]} label={t.tags[TAG_KEY[x]]} />
      ))}
    </div>
  );
}

/** Un plato agotado se distingue por la foto apagada y su etiqueta; el texto conserva el contraste. */
export const SOLD_OUT_IMAGE = "opacity-50 grayscale";

/**
 * Plato en la carta. `variant="photo"` es la tarjeta con foto grande (destacados, relacionados);
 * `variant="row"` es la fila compacta con miniatura, más fácil de recorrer en el celular.
 */
export function DishCard({ dish, location = null, variant = "row", priority }: { dish: Dish; location?: string | null; variant?: "row" | "photo"; priority?: boolean }) {
  const { t, href } = useI18n();
  const price = formatCop(priceAt(dish, location));
  const popular = dish.popular || dish.tags.includes("MAS_PEDIDO");
  const link = href(`/plato/${dish.slug}`);

  if (variant === "photo") {
    return (
      <article className={cx("group card relative flex w-full flex-col overflow-hidden")}>
        <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
          <DishImage src={dish.image} alt={dish.name} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" priority={priority} className={cx("transition-transform duration-700 group-hover:scale-105", dish.soldOut && SOLD_OUT_IMAGE)} />
          {popular && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-bg/90 px-2.5 py-1 text-[11px] font-semibold text-primary backdrop-blur">
              <HeartIcon className="h-3.5 w-3.5 fill-current" /> {t.tags.popular}
            </span>
          )}
          <FavoriteButton slug={dish.slug} name={dish.name} className="absolute top-2 right-2 z-10" />
        </div>
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="h-display text-xl leading-snug">
              <Link href={link} className="card-link" aria-label={fill(t.menu.viewDish, { name: dish.name })}>
                {dish.name}
              </Link>
            </h3>
            <p className="shrink-0 font-semibold tabular-nums">{price}</p>
          </div>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{dish.description}</p>
          <DishTags dish={dish} className="mt-auto pt-4" />
        </div>
      </article>
    );
  }

  return (
    <article className={cx("group relative flex gap-4 rounded-card p-3 -mx-3 transition-colors hover:bg-surface-2/60 sm:gap-5")}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline gap-3">
          <h3 className="flex-1 text-[17px] leading-snug font-semibold sm:flex-none">
            <Link href={link} className="card-link" aria-label={fill(t.menu.viewDish, { name: dish.name })}>
              {dish.name}
            </Link>
          </h3>
          {popular && <HeartIcon className="h-4 w-4 shrink-0 fill-current text-primary" />}
          <span className="hidden min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-line sm:block" aria-hidden />
          <p className="shrink-0 font-semibold tabular-nums">{price}</p>
        </div>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{dish.description}</p>
        <DishTags dish={dish} className="mt-2.5" />
      </div>
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-card bg-surface-2 sm:h-28 sm:w-28">
        <DishImage src={dish.image} alt="" sizes="112px" className={cx("transition-transform duration-700 group-hover:scale-105", dish.soldOut && SOLD_OUT_IMAGE)} />
        <FavoriteButton slug={dish.slug} name={dish.name} className="absolute top-0.5 right-0.5 z-10" />
      </div>
    </article>
  );
}
