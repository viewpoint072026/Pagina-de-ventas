"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { formatCop } from "@/lib/format";
import { MAX_QTY, useCart } from "../store/cart";
import { BagIcon, CloseIcon, TrashIcon } from "../icons";
import { QtyStepper } from "./QtyStepper";

export function CartDrawer({ freeShippingFrom }: { freeShippingFrom: number }) {
  const { lines, open, setOpen, subtotal, count, setQuantity, remove } = useCart();

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  if (!open) return null;
  const missing = Math.max(0, freeShippingFrom - subtotal);
  const progress = Math.min(100, (subtotal / freeShippingFrom) * 100);

  return (
    <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-label="Carrito">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] animate-fade-in" onClick={() => setOpen(false)} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper shadow-2xl animate-slide-in">
        <div className="flex h-16 items-center justify-between border-b border-line px-6">
          <p className="text-sm font-semibold uppercase tracking-[0.2em]">Tu carrito ({count})</p>
          <button onClick={() => setOpen(false)} aria-label="Cerrar carrito" className="p-1">
            <CloseIcon />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <BagIcon className="h-10 w-10 text-steel-400" />
            <p className="text-sm text-mute">Tu carrito está vacío.</p>
            <Link href="/tienda" onClick={() => setOpen(false)} className="btn-primary">
              Explorar la tienda
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-line px-6 py-4">
              <p className="text-xs">
                {missing > 0 ? (
                  <>
                    Te faltan <strong>{formatCop(missing)}</strong> para el envío gratis
                  </>
                ) : (
                  <strong>¡Tu pedido tiene envío estándar gratis!</strong>
                )}
              </p>
              <div className="mt-2 h-[3px] w-full bg-line">
                <div className="h-full bg-ink transition-all duration-700" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {lines.map((l) => (
                <li key={l.variantId} className="flex gap-4 py-5">
                  <Link href={`/producto/${l.slug}`} onClick={() => setOpen(false)} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-bone">
                    {l.image && <Image src={l.image} alt={l.name} fill sizes="96px" className="object-cover" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-mute">{l.brand}</p>
                        <Link href={`/producto/${l.slug}`} onClick={() => setOpen(false)} className="line-clamp-2 text-sm font-medium">
                          {l.name}
                        </Link>
                      </div>
                      <button onClick={() => remove(l.variantId)} aria-label={`Eliminar ${l.name}`} className="p-1 text-mute hover:text-ink">
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-mute">
                      <span className="inline-block h-3 w-3 rounded-full border border-line" style={{ background: l.colorHex }} />
                      {l.color} · Talla {l.size}
                    </p>
                    <div className="mt-auto flex items-end justify-between pt-3">
                      <QtyStepper small value={l.quantity} max={Math.min(MAX_QTY, l.stock || MAX_QTY)} onChange={(n) => setQuantity(l.variantId, n)} />
                      <div className="text-right">
                        {l.compareAtPrice && <p className="text-[11px] text-mute line-through">{formatCop(l.compareAtPrice * l.quantity)}</p>}
                        <p className="text-sm font-semibold">{formatCop(l.price * l.quantity)}</p>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-6 py-5">
              <div className="flex items-center justify-between text-sm">
                <span>Subtotal</span>
                <span className="font-semibold">{formatCop(subtotal)}</span>
              </div>
              <p className="mt-1 text-xs text-mute">Envío y cupones se calculan en el siguiente paso.</p>
              <div className="mt-5 grid gap-2">
                <Link href="/checkout" onClick={() => setOpen(false)} className="btn-primary w-full">
                  Finalizar compra
                </Link>
                <Link href="/carrito" onClick={() => setOpen(false)} className="btn-outline w-full">
                  Ver carrito
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
