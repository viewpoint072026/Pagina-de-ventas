import type { PaymentMethod, PaymentStatus } from "@prisma/client";
import type { Request } from "express";

/**
 * Cobro genérico: lo que una pasarela necesita saber, venga de un evento, una tarjeta de regalo
 * o (en la tarea 5) un pedido. El monto siempre lo calcula el servidor.
 */
export type Charge = {
  /** Referencia única que viaja a la pasarela y vuelve en la notificación. Su prefijo dice a qué pertenece (EV-, GC-…). */
  reference: string;
  /** Total en COP (entero). */
  amount: number;
  /** Texto que ve el cliente en la pasarela, p. ej. «Casa Leña · Noche de jazz (2 cupos)». */
  description: string;
  email: string;
  fullName: string;
  phone?: string | null;
  /** Vencimiento del intento de pago (Mercado Pago lo respeta). */
  expiresAt?: Date | null;
  /** Última transacción conocida (para consultar el estado). */
  providerTransactionId?: string | null;
};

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
  /** Monto cobrado en COP (para validar que coincide con lo que se debe). */
  amount?: number;
  raw?: unknown;
};

export type CheckoutContext = { returnUrl: string; notifyUrl: string; restaurantName: string };

/**
 * Adaptador de pasarela (los mismos de la tienda). Agregar otra = otra clase con esta interfaz
 * registrada en PaymentsService. Ninguna simula pagos: sin credenciales `configured` es falso
 * y no se ofrece.
 */
export interface PaymentProvider {
  readonly method: PaymentMethod;
  readonly label: string;
  readonly description: string;
  configured(): boolean;
  createCheckout(charge: Charge, ctx: CheckoutContext): Promise<PaymentAction>;
  /** Valida la firma de la notificación. Devuelve null si no es válida o no aplica. */
  parseWebhook(req: Request): Promise<PaymentUpdate | null>;
  /** Consulta el estado en la pasarela (opcional), p. ej. al volver del checkout. */
  fetchStatus?(charge: Charge, hint?: string): Promise<PaymentUpdate | null>;
}
