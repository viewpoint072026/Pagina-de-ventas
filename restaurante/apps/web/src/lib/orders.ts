import type { Locale } from "../i18n/config";
import type { PaymentMethod, PaymentOption } from "./events";

/** Tipos y utilidades del carrito y los pedidos, seguros en cliente y servidor. Los valores finales siempre los calcula la API. */

export type OrderType = "DELIVERY" | "PICKUP";
export type OrderStatus = "PENDING_PAYMENT" | "RECEIVED" | "PREPARING" | "READY" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED" | "REFUNDED";

export type Zone = { id: string; name: string; neighborhoods: string[]; fee: number; minOrder: number; freeFrom: number | null; etaMinutes: number };
export type OrderLocation = { slug: string; name: string; address: string; neighborhood: string | null; city: string; whatsapp: string | null; zones: Zone[] };
/** GET /orders/options */
export type OrderOptions = {
  delivery: boolean;
  pickup: boolean;
  giftCards: boolean;
  suggestedTipPercent: number;
  pickupMinutes: number;
  paymentMethods: PaymentOption[];
  locations: OrderLocation[];
};
/** GET /orders/slots */
export type OrderSlots = { asap: boolean; minutes: number; days: { date: string; slots: { at: string; time: string }[] }[] };

export type Problem = { code: "module" | "schedule" | "zone" | "minOrder" | "dish" | "options" | "service" | "coupon" | "giftCard"; message: string; line?: number };
/** POST /orders/quote */
export type Quote = {
  lines: { slug: string; name: string; image: string | null; options: string[]; unitPrice: number; quantity: number; total: number }[];
  subtotal: number;
  deliveryFee: number | null;
  freeDeliveryIn: number | null;
  discount: number;
  coupon: string | null;
  firstOrderOnly: boolean;
  tip: number;
  total: number;
  giftCard: { code: string; balance: number; amount: number } | null;
  due: number;
  paymentMethods: PaymentOption[];
  problems: Problem[];
};

/** GET /orders/:number */
export type TrackedOrder = {
  number: string;
  type: OrderType;
  status: OrderStatus;
  name: string;
  email: string;
  address: string | null;
  location: { slug: string; name: string; address: string; city: string; phone: string | null; whatsapp: string | null };
  scheduledFor: string | null;
  estimatedAt: string | null;
  createdAt: string;
  items: { slug: string; name: string; image: string | null; notes: string | null; quantity: number; unitPrice: number; total: number; options: string[] }[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  couponCode: string | null;
  tip: number;
  total: number;
  giftCardAmount: number;
  due: number;
  paymentMethod: PaymentMethod | null;
  paymentStatus: "PENDING" | "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "REFUNDED";
  paid: boolean;
  holdUntil: string | null;
  cancelReason: string | null;
  canCancel: boolean;
  paymentMethods: PaymentOption[];
  history: { status: OrderStatus; at: string }[];
};

// ------------------------------------------------------------------ carrito

export const MAX_QUANTITY = 20;
export const MAX_LINES = 40;

/** Nombre, opciones y precio son una copia para pintar el carrito al instante; la cotización los reemplaza. */
export type CartLine = { key: string; dish: string; options: string[]; notes: string; quantity: number; name: string; optionNames: string[]; image: string | null; unitPrice: number };
export type Cart = { location: string | null; type: OrderType; zoneId: string | null; neighborhood: string | null; lines: CartLine[] };

export const EMPTY_CART: Cart = { location: null, type: "DELIVERY", zoneId: null, neighborhood: null, lines: [] };

/** El mismo plato con las mismas opciones y la misma nota es una sola línea. */
export const lineKey = (dish: string, options: string[], notes: string) => [dish, [...options].sort().join(","), notes.trim().toLowerCase()].join("|");

export function addLine(lines: CartLine[], line: Omit<CartLine, "key">): CartLine[] {
  const key = lineKey(line.dish, line.options, line.notes);
  const found = lines.find((l) => l.key === key);
  if (found) return lines.map((l) => (l.key === key ? { ...l, ...line, key, quantity: Math.min(MAX_QUANTITY, l.quantity + line.quantity) } : l));
  return lines.length >= MAX_LINES ? lines : [...lines, { ...line, key }];
}

export const setQuantity = (lines: CartLine[], key: string, quantity: number): CartLine[] =>
  quantity <= 0 ? lines.filter((l) => l.key !== key) : lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(MAX_QUANTITY, quantity) } : l));

export const countItems = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

/** Lee el carrito guardado en el navegador; cualquier dato dañado se descarta. */
export function parseCart(raw: string | null): Cart {
  try {
    const c = JSON.parse(raw ?? "") as Partial<Cart>;
    const lines = (Array.isArray(c.lines) ? c.lines : []).filter(
      (l): l is CartLine => Boolean(l) && typeof l.key === "string" && typeof l.dish === "string" && Array.isArray(l.options) && Array.isArray(l.optionNames) && Number.isInteger(l.quantity) && l.quantity > 0 && Number.isFinite(l.unitPrice),
    );
    return {
      location: typeof c.location === "string" ? c.location : null,
      type: c.type === "PICKUP" ? "PICKUP" : "DELIVERY",
      zoneId: typeof c.zoneId === "string" ? c.zoneId : null,
      neighborhood: typeof c.neighborhood === "string" ? c.neighborhood : null,
      lines: lines.slice(0, MAX_LINES).map((l) => ({ ...l, notes: typeof l.notes === "string" ? l.notes : "", quantity: Math.min(MAX_QUANTITY, l.quantity) })),
    };
  } catch {
    return EMPTY_CART;
  }
}

/** Ajusta el carrito a lo que hoy ofrece el restaurante: sede, tipo de pedido y zona que existan. */
export function fitCart(cart: Cart, o: OrderOptions): Cart {
  const location = o.locations.find((l) => l.slug === cart.location) ?? o.locations[0];
  const canDeliver = o.delivery && Boolean(location?.zones.length);
  const type: OrderType = cart.type === "DELIVERY" ? (canDeliver || !o.pickup ? "DELIVERY" : "PICKUP") : o.pickup ? "PICKUP" : "DELIVERY";
  const zone = location?.zones.find((z) => z.id === cart.zoneId);
  const covered = Boolean(zone && cart.neighborhood && zone.neighborhoods.includes(cart.neighborhood));
  return { ...cart, location: location?.slug ?? null, type, zoneId: covered ? cart.zoneId : null, neighborhood: covered ? cart.neighborhood : null };
}

// ------------------------------------------------------------------ opciones del plato

export type OptionGroup = { id: string; name: string; minSelect: number; maxSelect: number; options: { id: string; name: string; priceDelta: number; isDefault: boolean }[] };

export const defaultOptions = (groups: OptionGroup[]) => groups.flatMap((g) => g.options.filter((o) => o.isDefault).slice(0, g.maxSelect).map((o) => o.id));

/** Marca o desmarca una opción. En los grupos de una sola opción, la nueva reemplaza a la anterior. */
export function toggleOption(group: OptionGroup, selected: string[], id: string): string[] {
  const inGroup = selected.filter((s) => group.options.some((o) => o.id === s));
  if (selected.includes(id)) return group.minSelect === 1 && group.maxSelect === 1 ? selected : selected.filter((s) => s !== id);
  if (group.maxSelect === 1) return [...selected.filter((s) => !inGroup.includes(s)), id];
  return inGroup.length >= group.maxSelect ? selected : [...selected, id];
}

/** Primer grupo al que le faltan opciones por elegir. */
export const incompleteGroup = (groups: OptionGroup[], selected: string[]) => groups.find((g) => g.options.filter((o) => selected.includes(o.id)).length < g.minSelect) ?? null;

// ------------------------------------------------------------------ textos

/** Identificador del envío (UUID v4): evita pedidos dobles si el navegador repite la petición. */
export function newKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Fecha y hora de Bogotá: «lunes, 28 de diciembre, 7:30 p. m.». */
export function orderWhen(iso: string, lang: Locale, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }) {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { timeZone: "America/Bogota", ...opts }).format(new Date(iso)).replace(/\u202f|\u00a0/g, " ").replace(/ ([ap])\. m\./, "\u00a0$1.\u00a0m."); // «p. m.» no se parte en dos renglones
}

/** Resumen del pedido para enviarlo por WhatsApp. */
export function whatsappOrder(
  labels: { intro: string; delivery: string; pickup: string; when: string; note: string; total: string },
  o: { type: OrderType; location: string; neighborhood: string | null; address: string; when: string; name: string; lines: { quantity: number; name: string; options: string[]; notes: string }[]; total: string },
): string {
  const place = o.type === "DELIVERY" ? [labels.delivery, [o.address, o.neighborhood].filter(Boolean).join(", ")] : [labels.pickup, o.location];
  return [
    labels.intro,
    "",
    ...o.lines.map((l) => `• ${l.quantity} × ${l.name}${l.options.length ? ` (${l.options.join(", ")})` : ""}${l.notes ? ` · ${labels.note}: ${l.notes}` : ""}`),
    "",
    place.filter(Boolean).join(": "),
    `${labels.when}: ${o.when}`,
    `${labels.total}: ${o.total}`,
    ...(o.name ? [o.name] : []),
  ].join("\n");
}
