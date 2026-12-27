"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import type { Cart, Quote } from "@/lib/orders";

export type QuoteExtras = { scheduledFor?: string | null; coupon?: string; giftCard?: string; tipPercent?: number; tip?: number };

/** Cuerpo de la cotización: el mismo que después se envía al confirmar. */
export const quoteBody = (cart: Cart, extras: QuoteExtras, locale: string) => ({
  location: cart.location,
  type: cart.type,
  zoneId: cart.type === "DELIVERY" ? (cart.zoneId ?? undefined) : undefined,
  items: cart.lines.map((l) => ({ dish: l.dish, quantity: l.quantity, options: l.options, notes: l.notes || undefined })),
  ...extras,
  locale,
});

/** Cotiza en la API cada vez que cambia el carrito (con una pausa corta). `stale` = el valor en pantalla se está actualizando. */
export function useQuote(cart: Cart, extras: QuoteExtras = {}) {
  const { lang } = useI18n();
  const [state, setState] = useState<{ body: string; quote: Quote | null; error: string | null }>({ body: "", quote: null, error: null });
  const [tick, setTick] = useState(0);
  const body = cart.location && cart.lines.length ? JSON.stringify(quoteBody(cart, extras, lang)) : "";

  useEffect(() => {
    if (!body) return;
    let alive = true;
    const id = setTimeout(() => {
      api<Quote>("/orders/quote", { method: "POST", json: JSON.parse(body) })
        .then((quote) => alive && setState({ body, quote, error: null }))
        .catch((e) => alive && setState((s) => ({ ...s, error: errorMessage(e) })));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [body, tick]);

  return { quote: body ? state.quote : null, error: body ? state.error : null, stale: Boolean(body) && state.body !== body, reload: () => setTick((t) => t + 1) };
}
