/**
 * Plantillas de correo transaccional. HTML sencillo con estilos en línea
 * (compatible con Gmail y Outlook) más versión de texto plano.
 */
import { formatCop } from "../common/money";

type Base = { store: string; webUrl: string };

export type TemplateVars = {
  welcome: Base & { name: string };
  passwordReset: Base & { name: string; url: string; minutes: number };
  passwordChanged: Base & { name: string };
  orderConfirmation: Base & {
    name: string;
    number: string;
    url: string;
    items: { name: string; variant: string; quantity: number; total: number }[];
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    paymentLabel: string;
  };
  orderStatus: Base & { name: string; number: string; url: string; statusLabel: string; tracking?: string | null };
};
export type TemplateName = keyof TemplateVars;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(store: string, title: string, body: string) {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f4f4f5;font-family:Helvetica,Arial,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e4e7">
<tr><td style="background:#0a0a0a;color:#fafafa;padding:22px 32px;font-size:15px;letter-spacing:6px;font-weight:600">${esc(store)}</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 16px;font-size:20px;font-weight:600">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid #e4e4e7;color:#71717a;font-size:12px">Este es un correo automático de ${esc(store)}. No respondas a esta dirección.</td></tr>
</table></td></tr></table></body></html>`;
}
const p = (t: string) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6">${t}</p>`;
const button = (url: string, label: string) =>
  `<p style="margin:22px 0"><a href="${esc(url)}" style="background:#0a0a0a;color:#fff;text-decoration:none;padding:12px 22px;font-size:13px;letter-spacing:1px">${esc(label)}</a></p>`;

type Rendered = { subject: string; html: string; text: string };

const templates: { [K in TemplateName]: (v: TemplateVars[K]) => Rendered } = {
  welcome: (v) => ({
    subject: `Bienvenido a ${v.store}`,
    html: layout(v.store, `Hola, ${v.name}`, p("Tu cuenta está lista. Guarda favoritos, sigue tus pedidos y compra más rápido con tus direcciones guardadas.") + button(v.webUrl, "Ir a la tienda")),
    text: `Hola, ${v.name}. Tu cuenta en ${v.store} está lista: ${v.webUrl}`,
  }),
  passwordReset: (v) => ({
    subject: "Restablece tu contraseña",
    html: layout(v.store, "Restablece tu contraseña", p(`Hola, ${esc(v.name)}. Recibimos una solicitud para cambiar tu contraseña. El enlace vence en ${v.minutes} minutos y solo se puede usar una vez.`) + button(v.url, "Crear nueva contraseña") + p("Si no la pediste, ignora este correo: tu contraseña no cambia.")),
    text: `Hola, ${v.name}. Restablece tu contraseña (vence en ${v.minutes} minutos): ${v.url}\nSi no la pediste, ignora este correo.`,
  }),
  passwordChanged: (v) => ({
    subject: "Tu contraseña cambió",
    html: layout(v.store, "Tu contraseña cambió", p(`Hola, ${esc(v.name)}. La contraseña de tu cuenta se acaba de cambiar y cerramos las demás sesiones.`) + p(`Si no fuiste tú, recupera el acceso en ${esc(v.webUrl)}/recuperar.`)),
    text: `Hola, ${v.name}. Tu contraseña cambió. Si no fuiste tú: ${v.webUrl}/recuperar`,
  }),
  orderConfirmation: (v) => {
    const rows = v.items
      .map((i) => `<tr><td style="padding:6px 0;font-size:13px">${esc(i.name)}<br><span style="color:#71717a">${esc(i.variant)} · x${i.quantity}</span></td><td align="right" style="font-size:13px">${formatCop(i.total)}</td></tr>`)
      .join("");
    const line = (label: string, value: string, bold = false) =>
      `<tr><td style="padding:4px 0;font-size:13px;${bold ? "font-weight:600" : "color:#52525b"}">${label}</td><td align="right" style="font-size:13px;${bold ? "font-weight:600" : ""}">${value}</td></tr>`;
    return {
      subject: `Pedido ${v.number} recibido`,
      html: layout(
        v.store,
        `Gracias por tu pedido, ${v.name}`,
        p(`Recibimos tu pedido <strong>${esc(v.number)}</strong>. Método de pago: ${esc(v.paymentLabel)}.`) +
          `<table role="presentation" width="100%" style="border-top:1px solid #e4e4e7;border-bottom:1px solid #e4e4e7;margin:12px 0">${rows}</table>` +
          `<table role="presentation" width="100%">${line("Subtotal", formatCop(v.subtotal))}${v.discount ? line("Descuento", `-${formatCop(v.discount)}`) : ""}${line("Envío", v.shipping ? formatCop(v.shipping) : "Gratis")}${line("Total", formatCop(v.total), true)}</table>` +
          button(v.url, "Ver mi pedido"),
      ),
      text: `Gracias por tu pedido ${v.number}. Total ${formatCop(v.total)}. Pago: ${v.paymentLabel}. Detalle: ${v.url}`,
    };
  },
  orderStatus: (v) => ({
    subject: `Pedido ${v.number}: ${v.statusLabel}`,
    html: layout(v.store, `Tu pedido está ${v.statusLabel.toLowerCase()}`, p(`Hola, ${esc(v.name)}. El pedido <strong>${esc(v.number)}</strong> cambió a: ${esc(v.statusLabel)}.`) + (v.tracking ? p(`Guía de envío: <strong>${esc(v.tracking)}</strong>`) : "") + button(v.url, "Ver pedido")),
    text: `Hola, ${v.name}. Tu pedido ${v.number} cambió a: ${v.statusLabel}.${v.tracking ? ` Guía: ${v.tracking}.` : ""} ${v.url}`,
  }),
};

export function renderTemplate<K extends TemplateName>(name: K, vars: TemplateVars[K]): Rendered {
  return templates[name](vars);
}
