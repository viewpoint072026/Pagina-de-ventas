import type { OrderStatus, OrderType } from "@/lib/orders";

export type Modifier = { group: string; option: string; priceDelta: number };
/** Pedido como lo entrega la API del panel. */
export type AdminOrder = {
  id: string;
  number: string;
  type: OrderType;
  status: OrderStatus;
  name: string;
  email: string;
  phone: string;
  line1: string | null;
  line2: string | null;
  neighborhood: string | null;
  city: string | null;
  notes: string | null;
  scheduledFor: string | null;
  estimatedAt: string | null;
  createdAt: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  tip: number;
  total: number;
  couponCode: string | null;
  giftCardAmount: number;
  paymentMethod: "WOMPI" | "MERCADOPAGO" | "PAYU" | "COD" | null;
  paymentStatus: "PENDING" | "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "REFUNDED";
  paymentReference: string;
  providerTransactionId: string | null;
  cancelReason: string | null;
  isDemo: boolean;
  items: { id: string; name: string; modifiers: Modifier[]; notes: string | null; quantity: number; total: number }[];
  location: { id: string; name: string };
  deliveryZone: { name: string } | null;
  events?: { id: string; type: string; status: OrderStatus | null; message: string | null; createdAt: string }[];
};
export type Board = { now: string; active: AdminOrder[]; pendingPayment: number; attention: AdminOrder[]; done: AdminOrder[] };

type Tone = "neutral" | "ok" | "warn" | "danger" | "primary";
export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  PENDING_PAYMENT: { label: "Pendiente de pago", tone: "neutral" },
  RECEIVED: { label: "Recibido", tone: "primary" },
  PREPARING: { label: "En preparación", tone: "warn" },
  READY: { label: "Listo", tone: "ok" },
  OUT_FOR_DELIVERY: { label: "En camino", tone: "ok" },
  DELIVERED: { label: "Entregado", tone: "neutral" },
  CANCELLED: { label: "Cancelado", tone: "danger" },
  REFUNDED: { label: "Reembolsado", tone: "danger" },
};
const METHOD = { WOMPI: "Wompi", MERCADOPAGO: "Mercado Pago", PAYU: "PayU", COD: "Contra entrega" } as const;

/** Siguiente paso del pedido, con el texto del botón. */
export function nextStep(o: Pick<AdminOrder, "status" | "type">): { to: OrderStatus; label: string } | null {
  if (o.status === "RECEIVED") return { to: "PREPARING", label: "Preparar" };
  if (o.status === "PREPARING") return { to: "READY", label: "Listo" };
  if (o.status === "READY") return o.type === "DELIVERY" ? { to: "OUT_FOR_DELIVERY", label: "Enviar" } : { to: "DELIVERED", label: "Entregar" };
  if (o.status === "OUT_FOR_DELIVERY") return { to: "DELIVERED", label: "Entregado" };
  return null;
}
export const previousStep = (o: Pick<AdminOrder, "status">): OrderStatus | null =>
  ({ PREPARING: "RECEIVED", READY: "PREPARING", OUT_FOR_DELIVERY: "READY" } as Partial<Record<OrderStatus, OrderStatus>>)[o.status] ?? null;

export const isActive = (o: Pick<AdminOrder, "status">) => ["RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY"].includes(o.status);
export const canCancel = (o: Pick<AdminOrder, "status">) => o.status === "PENDING_PAYMENT" || isActive(o);
/** Lo que falta por cobrar al entregar. */
export const toCollect = (o: AdminOrder) => (o.paymentMethod === "COD" && o.paymentStatus !== "APPROVED" && o.paymentStatus !== "REFUNDED" ? o.total - o.giftCardAmount : 0);
export const paymentLabel = (o: AdminOrder) => {
  if (!o.paymentMethod) return "Tarjeta de regalo";
  const state = { PENDING: o.paymentMethod === "COD" ? "por cobrar" : "sin confirmar", APPROVED: "pagado", DECLINED: "rechazado", VOIDED: "anulado", ERROR: "con error", REFUNDED: "reembolsado" }[o.paymentStatus];
  return `${METHOD[o.paymentMethod]} · ${state}`;
};
export const addressOf = (o: AdminOrder) => [o.line1, o.line2, o.neighborhood, o.city].filter(Boolean).join(", ");
export const waLink = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `57${digits}` : digits}?text=${encodeURIComponent(text)}`;
};
