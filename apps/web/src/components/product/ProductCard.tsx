"use client";

import Image from "next/image";
import Link from "next/link";
import type { ProductCard as P } from "@/lib/types";
import { cx } from "@/lib/format";
import { useFavorites } from "../store/favorites";
import { HeartIcon } from "../icons";
import { Price } from "./Price";
import { Stars } from "./Rating";

export function ProductCard({ product: p, priority, className }: { product: P; priority?: boolean; className?: string }) {
  const fav = useFavorites();
  const liked = fav.has(p.id);
  const [main, alt] = p.images;
  return (
    <article className={cx("group relative", className)}>
      <Link href={`/producto/${p.slug}`} className="block" aria-label={p.name}>
        <div className="relative aspect-[4/5] overflow-hidden bg-bone">
          {main && (
            <Image
              src={main.url}
              alt={main.alt || p.name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={cx("object-cover transition-all duration-[900ms] ease-[var(--ease-lux)] group-hover:scale-[1.04]", alt && "group-hover:opacity-0")}
            />
          )}
          {alt && (
            <Image src={alt.url} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100" />
          )}
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1 sm:left-3 sm:top-3">
            {p.discountPercent > 0 && <span className="badge bg-sale text-white">-{p.discountPercent}%</span>}
            {p.isNew && <span className="badge bg-paper text-ink">Nuevo</span>}
            {!p.isNew && p.isFeatured && <span className="badge bg-ink text-paper">Destacado</span>}
          </div>
          {!p.inStock && (
            <div className="absolute inset-x-0 bottom-0 bg-ink/80 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-paper">Agotado</div>
          )}
          {p.inStock && p.sizes.length > 1 && (
            <div className="absolute inset-x-0 bottom-0 hidden translate-y-full bg-white/90 px-3 py-2.5 text-[11px] tracking-wide backdrop-blur transition-transform duration-500 group-hover:translate-y-0 sm:block">
              <span className="text-mute">Tallas: </span>
              {p.sizes.join(" · ")}
            </div>
          )}
        </div>
      </Link>
      <button
        type="button"
        onClick={() => fav.toggle(p.id, p.name)}
        aria-pressed={liked}
        aria-label={liked ? `Quitar ${p.name} de favoritos` : `Guardar ${p.name} en favoritos`}
        className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/80 backdrop-blur transition-all hover:bg-white sm:right-3 sm:top-3"
      >
        <HeartIcon className={cx("h-[18px] w-[18px] transition-colors", liked ? "fill-ink text-ink" : "text-ink")} />
      </button>
      <div className="mt-3 space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mute">{p.brand.name}</p>
        <h3 className="line-clamp-1 text-sm font-medium">
          <Link href={`/producto/${p.slug}`}>{p.name}</Link>
        </h3>
        <Price price={p.price} compareAtPrice={p.compareAtPrice} discountPercent={p.discountPercent} />
        <div className="flex items-center justify-between pt-0.5">
          <div className="flex items-center gap-1">
            {p.colors.slice(0, 5).map((c) => (
              <span key={c.name} title={c.name} className="h-3 w-3 rounded-full border border-black/10" style={{ background: c.hex }} />
            ))}
            {p.colors.length > 5 && <span className="text-[10px] text-mute">+{p.colors.length - 5}</span>}
          </div>
          {p.ratingCount > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-mute">
              <Stars value={p.ratingAvg} className="h-3 w-3" /> ({p.ratingCount})
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
