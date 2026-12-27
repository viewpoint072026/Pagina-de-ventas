"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Quote, ShippingMethod } from "@/lib/types";
import { useCart } from "./cart";

/**
 * Pide a la API el cálculo oficial del carrito (precios, stock, cupón, envío)
 * cada vez que cambia algo, y corrige el carrito local si un producto ya no existe.
 */
export function useQuote(opts: { shippingMethod?: ShippingMethod; city?: string } = {}) {
  const cart = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const seq = useRef(0);
  const key = JSON.stringify([cart.lines.map((l) => [l.variantId, l.quantity]), cart.couponCode, opts.shippingMethod, opts.city]);

  useEffect(() => {
    if (!cart.ready) return;
    if (!cart.lines.length) {
      setQuote(null);
      return;
    }
    const n = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      api<Quote>("/cart/quote", {
        method: "POST",
        json: { items: cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), couponCode: cart.couponCode || undefined, shippingMethod: opts.shippingMethod, city: opts.city || undefined },
      })
        .then((q) => {
          if (n !== seq.current) return;
          setQuote(q);
          setError("");
          // Variantes que ya no existen: se quitan del carrito local.
          for (const l of cart.lines) if (!q.lines.some((x) => x.variantId === l.variantId)) cart.remove(l.variantId);
        })
        .catch((e) => n === seq.current && setError(errorMessage(e)))
        .finally(() => n === seq.current && setLoading(false));
    }, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cart.ready]);

  return { quote, loading, error };
}
