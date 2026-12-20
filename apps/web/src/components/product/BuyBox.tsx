"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ProductDetail } from "@/lib/types";
import { cx } from "@/lib/format";
import { MAX_QTY, useCart } from "../store/cart";
import { useFavorites } from "../store/favorites";
import { rememberProduct } from "../store/recent";
import { useToast } from "../store/toast";
import { QtyStepper } from "../layout/QtyStepper";
import { HeartIcon } from "../icons";

/** Selección de color, talla y cantidad con el stock real de cada combinación. */
export function BuyBox({ product: p }: { product: ProductDetail }) {
  const router = useRouter();
  const cart = useCart();
  const fav = useFavorites();
  const { notify } = useToast();
  const colors = useMemo(() => [...new Map(p.variants.map((v) => [v.color, v.colorHex])).entries()].map(([name, hex]) => ({ name, hex })), [p.variants]);
  const sizes = useMemo(() => [...new Set(p.variants.map((v) => v.size))], [p.variants]);
  const firstInStock = p.variants.find((v) => v.stock > 0);
  const [color, setColor] = useState(firstInStock?.color ?? colors[0]?.name);
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0] : null);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => rememberProduct(p.id), [p.id]);

  const variant = p.variants.find((v) => v.color === color && v.size === size);
  const stockFor = (s: string) => p.variants.find((v) => v.color === color && v.size === s)?.stock ?? 0;
  const max = Math.max(1, Math.min(MAX_QTY, variant?.stock ?? MAX_QTY));
  const liked = fav.has(p.id);

  const add = (buyNow: boolean) => {
    setError("");
    if (!size) return setError("Elige una talla");
    if (!variant || variant.stock <= 0) return setError("Esta combinación está agotada");
    const image = p.images.find((i) => i.color === color)?.url ?? p.images[0]?.url ?? null;
    const inCart = cart.lines.find((l) => l.variantId === variant.id)?.quantity ?? 0;
    if (inCart + qty > variant.stock) return setError(`Solo hay ${variant.stock} unidades y ya tienes ${inCart} en el carrito`);
    cart.add({ variantId: variant.id, productId: p.id, slug: p.slug, name: p.name, brand: p.brand.name, image, size: variant.size, color: variant.color, colorHex: variant.colorHex, price: p.price, compareAtPrice: p.compareAtPrice, stock: variant.stock }, qty);
    if (buyNow) router.push("/checkout");
    else {
      cart.setOpen(true);
      notify(`${p.name} agregado al carrito`, { tone: "success" });
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em]">
          Color: <span className="font-normal normal-case tracking-normal text-mute">{color}</span>
        </p>
        <div className="flex flex-wrap gap-2.5">
          {colors.map((c) => {
            const any = p.variants.some((v) => v.color === c.name && v.stock > 0);
            return (
              <button
                key={c.name}
                onClick={() => {
                  setColor(c.name);
                  setQty(1);
                  setError("");
                }}
                title={c.name}
                aria-label={`Color ${c.name}${any ? "" : " (agotado)"}`}
                aria-pressed={color === c.name}
                className={cx("relative h-9 w-9 rounded-full border border-black/10 transition-all", color === c.name ? "ring-1 ring-ink ring-offset-[3px]" : "hover:ring-1 hover:ring-steel-400 hover:ring-offset-[3px]", !any && "opacity-40")}
                style={{ background: c.hex }}
              >
                {!any && <span className="absolute left-1/2 top-1/2 h-px w-10 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-ink" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">Talla{size && <span className="font-normal normal-case tracking-normal text-mute">: {size}</span>}</p>
          <a href="/ayuda/preguntas-frecuentes#tallas" className="text-xs underline underline-offset-4">
            Guía de tallas
          </a>
        </div>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {sizes.map((s) => {
            const st = stockFor(s);
            return (
              <button
                key={s}
                disabled={st <= 0}
                onClick={() => {
                  setSize(s);
                  setQty(1);
                  setError("");
                }}
                aria-pressed={size === s}
                className={cx(
                  "relative h-11 border text-xs font-semibold transition-colors",
                  size === s ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-ink",
                  st <= 0 && "cursor-not-allowed text-steel-400 line-through hover:border-line",
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
        <p className="mt-3 h-4 text-xs" aria-live="polite">
          {variant ? (
            variant.stock <= 0 ? (
              <span className="text-sale">Agotado en esta talla</span>
            ) : variant.stock <= 5 ? (
              <span className="text-sale">¡Últimas {variant.stock} unidades!</span>
            ) : (
              <span className="text-ok">Disponible · {variant.stock} en inventario</span>
            )
          ) : (
            <span className="text-mute">{p.inStock ? "Selecciona una talla para ver la disponibilidad" : "Producto agotado"}</span>
          )}
        </p>
      </div>

      <div className="flex gap-3">
        <QtyStepper value={qty} max={max} onChange={(n) => setQty(Math.max(1, Math.min(max, n)))} />
        <button onClick={() => add(false)} disabled={!p.inStock} className="btn-primary flex-1">
          {p.inStock ? "Agregar al carrito" : "Agotado"}
        </button>
        <button
          onClick={() => fav.toggle(p.id, p.name)}
          aria-pressed={liked}
          aria-label={liked ? "Quitar de favoritos" : "Guardar en favoritos"}
          className="flex h-12 w-12 shrink-0 items-center justify-center border border-line bg-white hover:border-ink"
        >
          <HeartIcon className={cx("h-5 w-5", liked && "fill-ink")} />
        </button>
      </div>
      {p.inStock && (
        <button onClick={() => add(true)} className="btn-outline -mt-4 w-full">
          Comprar ahora
        </button>
      )}
      {error && (
        <p role="alert" className="-mt-3 text-sm text-sale">
          {error}
        </p>
      )}
    </div>
  );
}
