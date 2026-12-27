"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CouponForm, Totals } from "@/components/cart/Summary";
import { QtyStepper } from "@/components/layout/QtyStepper";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { MAX_QTY, useCart } from "@/components/store/cart";
import { useQuote } from "@/components/store/useQuote";
import { BagIcon, ShieldIcon, TrashIcon } from "@/components/icons";
import { api } from "@/lib/api";
import { formatCop } from "@/lib/format";
import type { ProductDetail } from "@/lib/types";

/** Permite cambiar talla/color de una línea sin volver a la ficha del producto. */
function VariantEditor({ slug, variantId, onDone }: { slug: string; variantId: string; onDone: () => void }) {
  const cart = useCart();
  const [p, setP] = useState<ProductDetail | null>(null);
  useEffect(() => {
    api<{ product: ProductDetail }>(`/catalog/products/${slug}`).then((r) => setP(r.product)).catch(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);
  if (!p) return <p className="mt-2 text-xs text-mute">Cargando opciones…</p>;
  const current = p.variants.find((v) => v.id === variantId);
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <select
        defaultValue={variantId}
        onChange={(e) => {
          const v = p.variants.find((x) => x.id === e.target.value);
          if (!v) return;
          cart.replace(variantId, { variantId: v.id, productId: p.id, slug: p.slug, name: p.name, brand: p.brand.name, image: p.images.find((i) => i.color === v.color)?.url ?? p.images[0]?.url ?? null, size: v.size, color: v.color, colorHex: v.colorHex, price: p.price, compareAtPrice: p.compareAtPrice, stock: v.stock });
          onDone();
        }}
        className="h-9 border border-line bg-white px-2 text-xs"
        aria-label="Cambiar talla y color"
      >
        {p.variants.map((v) => (
          <option key={v.id} value={v.id} disabled={v.stock <= 0 && v.id !== current?.id}>
            {v.color} · {v.size} {v.stock <= 0 ? "(agotado)" : ""}
          </option>
        ))}
      </select>
      <button onClick={onDone} className="text-xs underline">
        Cancelar
      </button>
    </div>
  );
}

export default function CartPage() {
  const cart = useCart();
  const { quote, loading, error } = useQuote();
  const [editing, setEditing] = useState<string | null>(null);

  if (cart.ready && cart.lines.length === 0) {
    return (
      <div className="container-x flex flex-col items-center py-28 text-center">
        <BagIcon className="h-12 w-12 text-steel-400" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Tu carrito está vacío</h1>
        <p className="mt-3 text-sm text-mute">Descubre la nueva temporada y encuentra tu próxima prenda favorita.</p>
        <Link href="/tienda" className="btn-primary mt-8">
          Ir a la tienda
        </Link>
        <RecentlyViewed />
      </div>
    );
  }
  const issues = quote?.lines.filter((l) => l.issue) ?? [];

  return (
    <div className="container-x pt-10">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Carrito</h1>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]">
        <div>
          {issues.length > 0 && (
            <div role="alert" className="mb-6 border border-sale/40 bg-sale/5 px-5 py-4 text-sm text-sale">
              Algunos productos cambiaron de disponibilidad. Ajusta las cantidades para continuar.
            </div>
          )}
          <ul className="divide-y divide-line border-y border-line">
            {cart.lines.map((l) => {
              const q = quote?.lines.find((x) => x.variantId === l.variantId);
              const price = q?.unitPrice ?? l.price;
              return (
                <li key={l.variantId} className="flex gap-5 py-6">
                  <Link href={`/producto/${l.slug}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-bone sm:w-32">
                    {l.image && <Image src={l.image} alt={l.name} fill sizes="128px" className="object-cover" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mute">{l.brand}</p>
                        <Link href={`/producto/${l.slug}`} className="font-medium">
                          {l.name}
                        </Link>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-mute">
                          <span className="h-3 w-3 rounded-full border border-line" style={{ background: l.colorHex }} /> {l.color} · Talla {l.size}
                          <button onClick={() => setEditing(editing === l.variantId ? null : l.variantId)} className="ml-2 underline underline-offset-2">
                            Cambiar
                          </button>
                        </p>
                        {editing === l.variantId && <VariantEditor slug={l.slug} variantId={l.variantId} onDone={() => setEditing(null)} />}
                        {q?.issue === "unavailable" && <p className="mt-2 text-xs font-semibold text-sale">Ya no está disponible</p>}
                        {q?.issue === "insufficient_stock" && <p className="mt-2 text-xs font-semibold text-sale">Solo quedan {q.stock} unidades</p>}
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{formatCop(price * l.quantity)}</p>
                        {l.quantity > 1 && <p className="text-xs text-mute">{formatCop(price)} c/u</p>}
                      </div>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <QtyStepper small value={l.quantity} max={Math.min(MAX_QTY, q?.stock || l.stock || MAX_QTY)} onChange={(n) => cart.setQuantity(l.variantId, n)} />
                      <button onClick={() => cart.remove(l.variantId)} className="flex items-center gap-1.5 text-xs text-mute hover:text-ink">
                        <TrashIcon className="h-4 w-4" /> Eliminar
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/tienda" className="link-underline mt-6 inline-block text-[11px] font-semibold uppercase tracking-[0.2em]">
            ← Seguir comprando
          </Link>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="border border-line bg-white p-6">
            <p className="mb-5 text-[12px] font-semibold uppercase tracking-[0.2em]">Resumen del pedido</p>
            <CouponForm quote={quote} />
            <div className="mt-6">
              <Totals quote={quote} loading={loading} />
            </div>
            {error && <p className="error-text mt-3">{error}</p>}
            <Link href="/checkout" aria-disabled={issues.length > 0} className={`btn-primary mt-6 w-full ${issues.length ? "pointer-events-none opacity-50" : ""}`}>
              Continuar al pago
            </Link>
            <p className="mt-4 flex items-center justify-center gap-2 text-[11px] text-mute">
              <ShieldIcon className="h-4 w-4" /> Pago seguro con Wompi, Mercado Pago o PayU
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
