/**
 * Correos de pedidos (tarea 5), en español e inglés según el idioma del cliente.
 * Se suman a las plantillas generales en templates.ts.
 */
import { button, esc, layout, p, type MailBase } from "./templates";

export type OrderMailLine = { quantity: number; name: string; details: string; total: string };
export type OrderMail = MailBase & {
  name: string;
  number: string;
  delivery: boolean;
  /** Hora prometida, ya formateada en el idioma del cliente. */
  when: string;
  /** Dirección de entrega o de la sede donde se recoge. */
  place: string;
  lines: OrderMailLine[];
  /** Subtotal, domicilio, descuento, propina, tarjeta de regalo y total, ya formateados. */
  totals: [string, string][];
  payment: string;
  trackUrl: string;
};

export type OrderTemplateVars = {
  orderReceived: OrderMail;
  /** Listo para recoger, o en camino si es a domicilio. */
  orderReady: OrderMail;
  orderCancelled: OrderMail & { reason: string; refund: "none" | "online" | "giftCard" };
  /** Aviso interno al correo de la sede. */
  orderNotify: OrderMail & { phone: string; email: string; notes: string; adminUrl: string };
};

type Rendered = { subject: string; html: string; text: string };

const table = (items: [string, string][], strongLast = false) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:6px 0 18px;font-size:14px;border-collapse:collapse">${items
    .map(([k, v], i) => {
      const last = strongLast && i === items.length - 1;
      return `<tr><td style="padding:7px 0;color:${last ? "#1c1a17;font-weight:600" : "#6b655c"};border-bottom:1px solid #efe7d9">${esc(k)}</td><td align="right" style="padding:7px 0;border-bottom:1px solid #efe7d9;font-weight:600">${esc(v)}</td></tr>`;
    })
    .join("")}</table>`;

const itemsHtml = (v: OrderMail) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:6px 0 0;font-size:14px;border-collapse:collapse">${v.lines
    .map((l) => `<tr><td style="padding:9px 0;border-bottom:1px solid #efe7d9"><strong>${l.quantity} × ${esc(l.name)}</strong>${l.details ? `<br><span style="font-size:13px;color:#6b655c">${esc(l.details)}</span>` : ""}</td><td align="right" valign="top" style="padding:9px 0;border-bottom:1px solid #efe7d9;white-space:nowrap">${esc(l.total)}</td></tr>`)
    .join("")}</table>`;

const itemsText = (v: OrderMail) => v.lines.map((l) => `${l.quantity} × ${l.name}${l.details ? ` (${l.details})` : ""} · ${l.total}`).join("\n");
const rowsText = (items: [string, string][]) => items.map(([k, val]) => `${k}: ${val}`).join("\n");

function facts(v: OrderMail): [string, string][] {
  const en = v.locale === "en";
  return [
    [en ? "Order" : "Pedido", v.number],
    [v.delivery ? (en ? "Estimated delivery" : "Entrega estimada") : en ? "Ready for pickup" : "Listo para recoger", v.when],
    [v.delivery ? (en ? "Deliver to" : "Entregar en") : en ? "Pick up at" : "Recoger en", v.place],
    [en ? "Payment" : "Pago", v.payment],
  ];
}

export const orderTemplates: { [K in keyof OrderTemplateVars]: (v: OrderTemplateVars[K]) => Rendered } = {
  orderReceived: (v) => {
    const en = v.locale === "en";
    const title = en ? `Thanks, ${v.name}. We got your order` : `Gracias, ${v.name}. Recibimos tu pedido`;
    const cta = en ? "Track my order" : "Seguir mi pedido";
    return {
      subject: en ? `Order ${v.number} received` : `Recibimos tu pedido ${v.number}`,
      html: layout(v, title, table(facts(v)) + itemsHtml(v) + table(v.totals, true) + button(v.trackUrl, cta)),
      text: `${title}\n${rowsText(facts(v))}\n\n${itemsText(v)}\n\n${rowsText(v.totals)}\n\n${cta}: ${v.trackUrl}`,
    };
  },
  orderReady: (v) => {
    const en = v.locale === "en";
    const title = v.delivery ? (en ? "Your order is on its way" : "Tu pedido va en camino") : en ? "Your order is ready" : "Tu pedido está listo";
    const intro = v.delivery
      ? en ? `Hi, ${v.name}. Order ${v.number} just left our kitchen for ${v.place}.` : `Hola, ${v.name}. El pedido ${v.number} acaba de salir hacia ${v.place}.`
      : en ? `Hi, ${v.name}. Order ${v.number} is waiting for you at ${v.place}.` : `Hola, ${v.name}. El pedido ${v.number} te espera en ${v.place}.`;
    const cta = en ? "See my order" : "Ver mi pedido";
    return { subject: `${title} · ${v.number}`, html: layout(v, title, p(esc(intro)) + button(v.trackUrl, cta)), text: `${intro}\n${cta}: ${v.trackUrl}` };
  },
  orderCancelled: (v) => {
    const en = v.locale === "en";
    const title = en ? "Your order was cancelled" : "Tu pedido se canceló";
    const intro = en ? `Hi, ${v.name}. Order ${v.number} was cancelled.` : `Hola, ${v.name}. El pedido ${v.number} quedó cancelado.`;
    const refund = {
      none: "",
      online: en ? "We'll refund your payment to the same method you used. How long it takes depends on your bank." : "Te devolveremos el pago por el mismo medio que usaste. El tiempo depende de tu banco.",
      giftCard: en ? "The amount you paid with your gift card is back in its balance." : "El valor que pagaste con la tarjeta de regalo ya volvió a su saldo.",
    }[v.refund];
    const reason = v.reason ? `${en ? "Reason" : "Motivo"}: ${v.reason}` : "";
    return {
      subject: en ? `Order ${v.number} cancelled` : `Pedido ${v.number} cancelado`,
      html: layout(v, title, [intro, reason, refund].filter(Boolean).map((x) => p(esc(x))).join("")),
      text: [intro, reason, refund].filter(Boolean).join("\n"),
    };
  },
  orderNotify: (v) => {
    const info: [string, string][] = [...facts(v), ["Cliente", v.name], ["Celular", v.phone], ["Correo", v.email], ...(v.notes ? ([["Notas", v.notes]] as [string, string][]) : [])];
    const title = `Pedido nuevo ${v.number}`;
    return {
      subject: `${title} · ${v.delivery ? "domicilio" : "para recoger"} · ${v.totals[v.totals.length - 1][1]}`,
      html: layout(v, title, table(info) + itemsHtml(v) + table(v.totals, true) + button(v.adminUrl, "Abrir el tablero")),
      text: `${title}\n${rowsText(info)}\n\n${itemsText(v)}\n\n${rowsText(v.totals)}\n\nTablero: ${v.adminUrl}`,
    };
  },
};
