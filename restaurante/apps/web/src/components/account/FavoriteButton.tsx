"use client";

import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { cx } from "@/lib/format";
import { BookmarkIcon } from "../icons";
import { useFavorites } from "./FavoritesProvider";

/** Guardar o quitar un plato de favoritos. Sin sesión, lleva a ingresar y lo guarda al volver. */
export function FavoriteButton({ slug, name, withLabel, className }: { slug: string; name: string; withLabel?: boolean; className?: string }) {
  const { t } = useI18n();
  const f = t.account.favorites;
  const { has, toggle } = useFavorites();
  const on = has(slug);
  return (
    <button
      type="button"
      aria-label={fill(f.named, { action: on ? f.remove : f.add, name })}
      title={on ? f.remove : f.add}
      onClick={() => void toggle(slug)}
      className={cx(withLabel ? "btn-ghost px-4" : "grid h-10 w-10 place-items-center", on && "text-primary", className)}
    >
      {withLabel ? (
        <><BookmarkIcon className="h-5 w-5" filled={on} /> {on ? f.saved : f.add}</>
      ) : (
        // El área táctil es mayor que el círculo visible.
        <span className="grid h-8 w-8 place-items-center rounded-full bg-bg/90 shadow-sm backdrop-blur"><BookmarkIcon className="h-[18px] w-[18px]" filled={on} /></span>
      )}
    </button>
  );
}
