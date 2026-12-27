import type { OrderStatus, PaymentMethod, ShippingMethod } from "@prisma/client";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Pendiente de pago",
  PAID: "Pagado",
  PROCESSING: "En preparación",
  SHIPPED: "Enviado",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
  REFUNDED: "Reembolsado",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  WOMPI: "Wompi",
  MERCADOPAGO: "Mercado Pago",
  PAYU: "PayU",
  COD: "Pago contra entrega",
};

export const SHIPPING_LABEL: Record<ShippingMethod, string> = {
  STANDARD: "Envío estándar",
  EXPRESS: "Envío express",
  PICKUP: "Recoger en tienda",
};
