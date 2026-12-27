import type { Order, PaymentMethod, PaymentStatus } from "@prisma/client";
import type { Request } from "express";

/** Lo que el navegador debe hacer para pagar. */
export type PaymentAction =
  | { type: "redirect"; url: string }
  | { type: "form"; url: string; fields: Record<string, string> }
  | { type: "none" };

/** Resultado normalizado de una notificación o consulta a la pasarela. */
export type PaymentUpdate = {
  reference: string;
  status: PaymentStatus;
  transactionId?: string;
  /** Monto cobrado en COP (para validar que coincide con el pedido). */
  amount?: number;
  raw?: unknown;
};

export type CheckoutContext = { returnUrl: string; notifyUrl: string; storeName: string };

/**
 * Adaptador de pasarela. Agregar otra = otra clase con esta interfaz
 * registrada en PaymentsService. Ninguna simula pagos: sin credenciales
 * `configured` es falso y no se ofrece en el checkout.
 */
export interface PaymentProvider {
  readonly method: PaymentMethod;
  readonly label: string;
  readonly description: string;
  configured(): boolean;
  createCheckout(order: Order, ctx: CheckoutContext): Promise<PaymentAction>;
  /** Valida la firma de la notificación. Devuelve null si no es válida o no aplica. */
  parseWebhook(req: Request): Promise<PaymentUpdate | null>;
  /** Consulta el estado en la pasarela (opcional), p. ej. al volver del checkout. */
  fetchStatus?(order: Order, hint?: string): Promise<PaymentUpdate | null>;
}
