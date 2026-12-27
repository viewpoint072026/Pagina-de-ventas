"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { addLine, countItems, EMPTY_CART, fitCart, parseCart, setQuantity, type Cart, type CartLine, type OrderOptions } from "@/lib/orders";

const STORAGE_KEY = "restaurante_carrito";

type Ctx = {
  cart: Cart;
  /** false hasta leer el navegador: evita mostrar «vacío» por un instante. */
  ready: boolean;
  count: number;
  add: (line: Omit<CartLine, "key">) => void;
  quantity: (key: string, n: number) => void;
  update: (patch: Partial<Omit<Cart, "lines">>) => void;
  fit: (o: OrderOptions) => void;
  /** Cambia todo el pedido por otro (volver a pedir). */
  replace: (cart: Omit<Cart, "lines"> & { lines: Omit<CartLine, "key">[] }) => void;
  clear: () => void;
};

const CartContext = createContext<Ctx | null>(null);

/** Carrito del sitio: vive en el navegador (sin cuenta) y se comparte entre pestañas. */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => {
      try {
        return parseCart(window.localStorage.getItem(STORAGE_KEY));
      } catch {
        return EMPTY_CART;
      }
    };
    setCart(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setCart(read());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const next = JSON.stringify(cart);
      if (window.localStorage.getItem(STORAGE_KEY) !== next) window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Navegación privada sin almacenamiento: el carrito dura lo que dure la pestaña.
    }
  }, [cart, ready]);

  const add = useCallback((line: Omit<CartLine, "key">) => setCart((c) => ({ ...c, lines: addLine(c.lines, line) })), []);
  const quantity = useCallback((key: string, n: number) => setCart((c) => ({ ...c, lines: setQuantity(c.lines, key, n) })), []);
  const update = useCallback((patch: Partial<Omit<Cart, "lines">>) => setCart((c) => ({ ...c, ...patch })), []);
  const fit = useCallback((o: OrderOptions) => setCart((c) => fitCart(c, o)), []);
  const replace = useCallback((next: Omit<Cart, "lines"> & { lines: Omit<CartLine, "key">[] }) => setCart({ ...next, lines: next.lines.reduce<CartLine[]>(addLine, []) }), []);
  const clear = useCallback(() => setCart((c) => ({ ...c, lines: [] })), []);

  const value = useMemo(() => ({ cart, ready, count: countItems(cart.lines), add, quantity, update, fit, replace, clear }), [cart, ready, add, quantity, update, fit, replace, clear]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return ctx;
}
