"use client";

import { useState } from "react";
import type { Quote } from "@/lib/types";
import { formatCop } from "@/lib/format";
import { useCart } from "../store/cart";
import { TagIcon } from "../icons";

export function CouponForm({ quote }: { quote: Quote | null }) {
  const { couponCode, setCouponCode } = useCart();
  const [value, setValue] = useState("");
  const c = quote?.coupon;
  if (couponCode) {
    return (
      <div className="flex items-center justify-between gap-3 border border-dashed border-line bg-white px-4 py-3 text-sm">
        <span className="flex flex-wrap items-center gap-2">
          <TagIcon className="h-4 w-4" />
          <span className="font-semibold">{couponCode}</span>
          {c && <span className={c.valid ? "text-ok" : "text-sale"}>· {c.message}</span>}
        </span>
        <button type="button" onClick={() => setCouponCode("")} className="text-xs underline underline-offset-4">
          Quitar
        </button>
      </div>
    );
  }
  // Sin <form> propio: este bloque también vive dentro del formulario del checkout.
  const apply = () => {
    if (value.trim()) setCouponCode(value.trim().toUpperCase());
    setValue("");
  };
  return (
    <div className="flex gap-2" role="group" aria-label="Cupón de descuento">
      <label htmlFor="coupon" className="sr-only">
        Cupón de descuento
      </label>
      <input
        id="coupon"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
        }}
        placeholder="Cupón de descuento"
        className="field h-11 uppercase placeholder:normal-case"
        maxLength={40}
      />
      <button type="button" onClick={apply} className="btn-outline h-11 px-4">
        Aplicar
      </button>
    </div>
  );
}

export function Totals({ quote, loading }: { quote: Quote | null; loading?: boolean }) {
  if (!quote) return <div className="skeleton h-40" />;
  const row = (label: string, value: string, cls = "") => (
    <div className={`flex items-center justify-between ${cls}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
  return (
    <div className={`space-y-3 text-sm transition-opacity ${loading ? "opacity-60" : ""}`}>
      {row(`Subtotal (${quote.itemCount} ${quote.itemCount === 1 ? "producto" : "productos"})`, formatCop(quote.subtotal))}
      {quote.savings > 0 && row("Ahorro en ofertas", `-${formatCop(quote.savings)}`, "text-ok text-xs")}
      {quote.discount > 0 && row(`Cupón ${quote.coupon?.code}`, `-${formatCop(quote.discount)}`, "text-ok")}
      {row("Envío", quote.shipping ? formatCop(quote.shipping) : "Gratis")}
      {quote.missingForFreeShipping > 0 && quote.shippingMethod === "STANDARD" && (
        <p className="text-xs text-mute">Agrega {formatCop(quote.missingForFreeShipping)} más para envío estándar gratis.</p>
      )}
      <div className="metal-line my-2" />
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.18em]">Total</span>
        <span className="text-2xl font-semibold tabular-nums">{formatCop(quote.total)}</span>
      </div>
      <p className="text-right text-[11px] text-mute">Precios en pesos colombianos (COP), IVA incluido.</p>
    </div>
  );
}
