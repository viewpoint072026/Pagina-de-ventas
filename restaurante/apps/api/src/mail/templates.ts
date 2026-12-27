/**
 * Plantillas de correo transaccional en español e inglés (según el idioma del cliente).
 * HTML sencillo con estilos en línea (compatible con Gmail y Outlook) más versión de texto plano.
 * Reservas (tarea 4), pedidos (tarea 5) y eventos y tarjetas de regalo (tarea 6) viven en sus propios archivos.
 */
import { eventTemplates, type EventTemplateVars } from "./event-templates";
import { orderTemplates, type OrderTemplateVars } from "./order-templates";
import { reservationTemplates, type ReservationTemplateVars } from "./reservation-templates";

export type MailLocale = "es" | "en";
export type MailBase = { restaurant: string; webUrl: string; locale: MailLocale };
type Base = MailBase;

export type TemplateVars = {
  welcome: Base & { name: string };
  passwordReset: Base & { name: string; url: string; minutes: number };
  passwordChanged: Base & { name: string; recoverUrl: string };
  contactNotice: Base & { name: string; email: string; phone: string; subject: string; message: string; adminUrl: string };
  newsletterWelcome: Base;
} & ReservationTemplateVars & EventTemplateVars & OrderTemplateVars;
export type TemplateName = keyof TemplateVars;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Colores de la identidad Casa Leña: carbón, crema y terracota. */
export function layout(v: Base, title: string, body: string) {
  const footer = v.locale === "en" ? `This is an automatic email from ${esc(v.restaurant)}. Please do not reply.` : `Este es un correo automático de ${esc(v.restaurant)}. No respondas a esta dirección.`;
  return `<!doctype html><html lang="${v.locale}"><body style="margin:0;background:#f6f1e7;font-family:Helvetica,Arial,sans-serif;color:#1c1a17">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6dccb;border-radius:12px;overflow:hidden">
<tr><td style="background:#1c1a17;color:#f6f1e7;padding:22px 32px;font-size:20px;font-family:Georgia,serif">${esc(v.restaurant)}</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 16px;font-size:20px;font-family:Georgia,serif;font-weight:600">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid #e6dccb;color:#6b655c;font-size:12px">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
export const p = (t: string) => `<p style="margin:0 0 14px;font-size:14px;line-height:1.6">${t}</p>`;
export const button = (url: string, label: string) =>
  `<p style="margin:22px 0"><a href="${esc(url)}" style="background:#c4622d;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px;font-weight:600">${esc(label)}</a></p>`;

type Rendered = { subject: string; html: string; text: string };


const templates: { [K in TemplateName]: (v: TemplateVars[K]) => Rendered } = {
  welcome: (v) =>
    v.locale === "en"
      ? {
          subject: `Welcome to ${v.restaurant}`,
          html: layout(v, `Hi, ${v.name}`, p("Your account is ready. Book a table, order for delivery or pickup and keep your favorite dishes in one place.") + button(v.webUrl + "/en", "Go to the website")),
          text: `Hi, ${v.name}. Your ${v.restaurant} account is ready: ${v.webUrl}/en`,
        }
      : {
          subject: `Bienvenido a ${v.restaurant}`,
          html: layout(v, `Hola, ${v.name}`, p("Tu cuenta está lista. Reserva mesa, pide a domicilio o para recoger y guarda tus platos favoritos.") + button(v.webUrl, "Ir al sitio")),
          text: `Hola, ${v.name}. Tu cuenta en ${v.restaurant} está lista: ${v.webUrl}`,
        },
  passwordReset: (v) =>
    v.locale === "en"
      ? {
          subject: "Reset your password",
          html: layout(v, "Reset your password", p(`Hi, ${esc(v.name)}. We received a request to change your password. The link expires in ${v.minutes} minutes and can only be used once.`) + button(v.url, "Create a new password") + p("If you didn't ask for it, ignore this email: your password stays the same.")),
          text: `Hi, ${v.name}. Reset your password (expires in ${v.minutes} minutes): ${v.url}\nIf you didn't ask for it, ignore this email.`,
        }
      : {
          subject: "Restablece tu contraseña",
          html: layout(v, "Restablece tu contraseña", p(`Hola, ${esc(v.name)}. Recibimos una solicitud para cambiar tu contraseña. El enlace vence en ${v.minutes} minutos y solo se puede usar una vez.`) + button(v.url, "Crear nueva contraseña") + p("Si no la pediste, ignora este correo: tu contraseña no cambia.")),
          text: `Hola, ${v.name}. Restablece tu contraseña (vence en ${v.minutes} minutos): ${v.url}\nSi no la pediste, ignora este correo.`,
        },
  passwordChanged: (v) =>
    v.locale === "en"
      ? {
          subject: "Your password changed",
          html: layout(v, "Your password changed", p(`Hi, ${esc(v.name)}. Your account password was just changed and we signed out your other sessions.`) + p(`If it wasn't you, recover access at ${esc(v.recoverUrl)}.`)),
          text: `Hi, ${v.name}. Your password changed. If it wasn't you: ${v.recoverUrl}`,
        }
      : {
          subject: "Tu contraseña cambió",
          html: layout(v, "Tu contraseña cambió", p(`Hola, ${esc(v.name)}. La contraseña de tu cuenta se acaba de cambiar y cerramos las demás sesiones.`) + p(`Si no fuiste tú, recupera el acceso en ${esc(v.recoverUrl)}.`)),
          text: `Hola, ${v.name}. Tu contraseña cambió. Si no fuiste tú: ${v.recoverUrl}`,
        },
  // Aviso interno al restaurante: siempre en español (es para el equipo, no para el cliente).
  contactNotice: (v) => ({
    subject: `Nuevo mensaje: ${v.subject} · ${v.name}`,
    html: layout(
      v,
      `Nuevo mensaje de ${v.name}`,
      p(`<strong>Asunto:</strong> ${esc(v.subject)}<br><strong>Correo:</strong> ${esc(v.email)}${v.phone ? `<br><strong>Teléfono:</strong> ${esc(v.phone)}` : ""}`) +
        p(esc(v.message).replace(/\n/g, "<br>")) +
        button(v.adminUrl, "Ver en el panel"),
    ),
    text: `Nuevo mensaje de ${v.name} (${v.email}${v.phone ? `, ${v.phone}` : ""})\nAsunto: ${v.subject}\n\n${v.message}\n\nPanel: ${v.adminUrl}`,
  }),
  newsletterWelcome: (v) =>
    v.locale === "en"
      ? {
          subject: `You're on the ${v.restaurant} list`,
          html: layout(v, "Thanks for subscribing", p("Once a month we'll send you the dish of the month, upcoming events and exclusive offers for direct orders. No spam.") + button(v.webUrl + "/en", "Visit the website") + p(`To unsubscribe, reply to any of our emails or write to us from the contact page.`)),
          text: `Thanks for subscribing to ${v.restaurant}. Once a month: dish of the month, events and offers. ${v.webUrl}/en`,
        }
      : {
          subject: `Ya estás en la lista de ${v.restaurant}`,
          html: layout(v, "Gracias por suscribirte", p("Una vez al mes te contaremos el plato del mes, los próximos eventos y ofertas exclusivas para pedidos directos. Sin spam.") + button(v.webUrl, "Ir al sitio") + p("Para darte de baja, escríbenos desde la página de contacto.")),
          text: `Gracias por suscribirte a ${v.restaurant}. Una vez al mes: plato del mes, eventos y ofertas. ${v.webUrl}`,
        },
  ...reservationTemplates,
  ...eventTemplates,
  ...orderTemplates,
};

export function renderTemplate<K extends TemplateName>(name: K, vars: TemplateVars[K]): Rendered {
  return templates[name](vars);
}
