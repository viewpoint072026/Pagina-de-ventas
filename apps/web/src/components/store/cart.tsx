"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { load, save } from "@/lib/storage";

/**
 * Carrito del navegador. Guarda una copia de los datos para pintar al instante;
 * el precio, el stock, el cupón y el envío los recalcula siempre la API
 * (POST /cart/quote) en el carrito y el checkout.
 */
export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  brand: string;
  image: string | null;
  size: string;
  color: string;
  colorHex: string;
  price: number;
  compareAtPrice: number | null;
  quantity: number;
  stock: number;
};

type Ctx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  ready: boolean;
  open: boolean;
  couponCode: string;
  setOpen: (v: boolean) => void;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  replace: (variantId: string, line: Omit<CartLine, "quantity">) => void;
  clear: () => void;
  setCouponCode: (code: string) => void;
};

const KEY = "tienda.cart.v1";
const COUPON_KEY = "tienda.coupon.v1";
export const MAX_QTY = 10;

const CartCtx = createContext<Ctx | null>(null);
export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart fuera de CartProvider");
  return c;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [couponCode, setCoupon] = useState("");
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setLines(load<CartLine[]>(KEY, []).filter((l) => l && l.variantId && l.quantity > 0));
    setCoupon(load<string>(COUPON_KEY, ""));
    setReady(true);
    // Sincroniza entre pestañas.
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setLines(load<CartLine[]>(KEY, []));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (ready) save(KEY, lines);
  }, [lines, ready]);

  const add = useCallback<Ctx["add"]>((line, quantity = 1) => {
    setLines((ls) => {
      const found = ls.find((l) => l.variantId === line.variantId);
      const max = Math.min(MAX_QTY, line.stock);
      if (found) return ls.map((l) => (l.variantId === line.variantId ? { ...l, ...line, quantity: Math.min(max, l.quantity + quantity) } : l));
      return [...ls, { ...line, quantity: Math.min(max, quantity) }];
    });
  }, []);
  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setLines((ls) => ls.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(1, Math.min(MAX_QTY, l.stock || MAX_QTY, quantity)) } : l)));
  }, []);
  const remove = useCallback((variantId: string) => setLines((ls) => ls.filter((l) => l.variantId !== variantId)), []);
  const replace = useCallback<Ctx["replace"]>((variantId, line) => {
    setLines((ls) => {
      const old = ls.find((l) => l.variantId === variantId);
      if (!old) return ls;
      const rest = ls.filter((l) => l.variantId !== variantId && l.variantId !== line.variantId);
      const merged = ls.find((l) => l.variantId === line.variantId);
      const quantity = Math.min(MAX_QTY, line.stock, old.quantity + (merged?.quantity ?? 0));
      const idx = ls.findIndex((l) => l.variantId === variantId);
      rest.splice(Math.min(idx, rest.length), 0, { ...line, quantity: Math.max(1, quantity) });
      return rest;
    });
  }, []);
  const clear = useCallback(() => {
    setLines([]);
    setCoupon("");
    save(COUPON_KEY, "");
  }, []);
  const setCouponCode = useCallback((code: string) => {
    setCoupon(code);
    save(COUPON_KEY, code);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((n, l) => n + l.price * l.quantity, 0),
      ready,
      open,
      couponCode,
      setOpen,
      add,
      setQuantity,
      remove,
      replace,
      clear,
      setCouponCode,
    }),
    [lines, ready, open, couponCode, add, setQuantity, remove, replace, clear, setCouponCode],
  );
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
