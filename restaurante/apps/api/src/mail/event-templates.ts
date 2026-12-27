/**
 * Correos de eventos, eventos privados y tarjetas de regalo (tarea 6), en español e inglés según
 * el idioma del cliente. Se suman a las plantillas generales en templates.ts.
 */
import { button, esc, layout, p, type MailBase } from "./templates";

type Rendered = { subject: string; html: string; text: string };

export type EventTemplateVars = {
  /** Inscripción confirmada: gratis, pagada en línea o con pago en el restaurante. */
  eventRegistration: MailBase & { name: string; event: string; when: string; place: string; seats: number; total: string; code: string; manageUrl: string; payment: "free" | "online" | "venue" };
  eventRegistrationCancelled: MailBase & { name: string; event: string; when: string; code: string };
  /** El restaurante canceló el evento. */
  eventCancelled: MailBase & { name: string; event: string; when: string; paid: boolean };
  privateEventReceived: MailBase & { name: string; eventType: string; date: string; guests: number };
  /** Aviso interno al correo del restaurante. */
  privateEventNotify: MailBase & { name: string; email: string; phone: string; company: string; eventType: string; date: string; guests: number; budget: string; location: string; message: string; adminUrl: string };
  giftCard: MailBase & { recipient: string; from: string; amount: string; message: string; code: string; expires: string; balanceUrl: string };
  giftCardReceipt: MailBase & { name: string; recipient: string; amount: string; code: string; expires: string; sentToRecipient: boolean; sendDate: string };
};

/** Tabla de datos (etiqueta: valor) para resúmenes. */
const rows = (items: [string, string][]) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:6px 0 18px;font-size:14px;border-collapse:collapse">${items
    .map(([k, v]) => `<tr><td style="padding:7px 0;color:#6b655c;border-bottom:1px solid #efe7d9;width:40%">${esc(k)}</td><td style="padding:7px 0;border-bottom:1px solid #efe7d9;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
const textRows = (items: [string, string][]) => items.map(([k, v]) => `${k}: ${v}`).join("\n");

/** Tarjeta de regalo dibujada con tablas (se ve igual en Gmail y Outlook). */
const giftBox = (restaurant: string, amount: string, code: string, label: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;background:#1c1a17;border-radius:14px"><tr><td style="padding:26px 28px;color:#f6f1e7">
<p style="margin:0;font-family:Georgia,serif;font-size:18px">${esc(restaurant)}</p>
<p style="margin:18px 0 4px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#b8955a">${esc(label)}</p>
<p style="margin:0;font-family:Georgia,serif;font-size:34px">${esc(amount)}</p>
<p style="margin:18px 0 0;font-family:Menlo,Consolas,monospace;font-size:18px;letter-spacing:2px">${esc(code)}</p>
</td></tr></table>`;

export const eventTemplates: { [K in keyof EventTemplateVars]: (v: EventTemplateVars[K]) => Rendered } = {
  eventRegistration: (v) => {
    const en = v.locale === "en";
    const pay = {
      free: en ? "Free entry" : "Entrada libre",
      online: en ? `${v.total} · paid online` : `${v.total} · pagado en línea`,
      venue: en ? `${v.total} · pay at the restaurant` : `${v.total} · pagas en el restaurante`,
    }[v.payment];
    const items: [string, string][] = en
      ? [["Event", v.event], ["When", v.when], ["Where", v.place], ["Seats", String(v.seats)], ["Payment", pay], ["Code", v.code]]
      : [["Evento", v.event], ["Cuándo", v.when], ["Dónde", v.place], ["Cupos", String(v.seats)], ["Pago", pay], ["Código", v.code]];
    const venueNote = v.payment === "venue" ? (en ? "Please arrive 15 minutes early to pay at the front desk." : "Llega 15 minutos antes para pagar en la entrada.") : "";
    return en
      ? {
          subject: `You're in: ${v.event}`,
          html: layout(v, `See you there, ${v.name}`, p("Your spot is confirmed. Show this code at the door.") + rows(items) + (venueNote ? p(venueNote) : "") + button(v.manageUrl, "View or cancel my registration")),
          text: `See you there, ${v.name}. Your spot is confirmed.\n${textRows(items)}\n${venueNote}\nView or cancel: ${v.manageUrl}`,
        }
      : {
          subject: `Tu cupo está listo: ${v.event}`,
          html: layout(v, `Te esperamos, ${v.name}`, p("Tu inscripción quedó confirmada. Muestra este código en la entrada.") + rows(items) + (venueNote ? p(venueNote) : "") + button(v.manageUrl, "Ver o cancelar mi inscripción")),
          text: `Te esperamos, ${v.name}. Tu inscripción quedó confirmada.\n${textRows(items)}\n${venueNote}\nVer o cancelar: ${v.manageUrl}`,
        };
  },
  eventRegistrationCancelled: (v) =>
    v.locale === "en"
      ? {
          subject: `Registration cancelled: ${v.event}`,
          html: layout(v, "Your registration was cancelled", p(`Hi, ${esc(v.name)}. We cancelled registration ${esc(v.code)} for ${esc(v.event)} (${esc(v.when)}). Your seats are free for someone else.`) + p("We hope to see you at another event.")),
          text: `Hi, ${v.name}. Registration ${v.code} for ${v.event} (${v.when}) was cancelled.`,
        }
      : {
          subject: `Inscripción cancelada: ${v.event}`,
          html: layout(v, "Cancelamos tu inscripción", p(`Hola, ${esc(v.name)}. Cancelamos la inscripción ${esc(v.code)} a ${esc(v.event)} (${esc(v.when)}). Tus cupos quedan libres para otra persona.`) + p("Esperamos verte en otro evento.")),
          text: `Hola, ${v.name}. Cancelamos la inscripción ${v.code} a ${v.event} (${v.when}).`,
        },
  eventCancelled: (v) => {
    const en = v.locale === "en";
    const refund = v.paid ? (en ? "We will refund your payment in full to the same payment method within the next 5 business days." : "Te devolveremos el valor completo al mismo medio de pago en los próximos 5 días hábiles.") : "";
    return en
      ? {
          subject: `Event cancelled: ${v.event}`,
          html: layout(v, "We had to cancel this event", p(`Hi, ${esc(v.name)}. We're sorry: ${esc(v.event)} (${esc(v.when)}) has been cancelled.`) + (refund ? p(refund) : "") + button(`${v.webUrl}/en/events`, "See other events")),
          text: `Hi, ${v.name}. ${v.event} (${v.when}) has been cancelled. ${refund}\n${v.webUrl}/en/events`,
        }
      : {
          subject: `Evento cancelado: ${v.event}`,
          html: layout(v, "Tuvimos que cancelar este evento", p(`Hola, ${esc(v.name)}. Lo sentimos: ${esc(v.event)} (${esc(v.when)}) se canceló.`) + (refund ? p(refund) : "") + button(`${v.webUrl}/eventos`, "Ver otros eventos")),
          text: `Hola, ${v.name}. ${v.event} (${v.when}) se canceló. ${refund}\n${v.webUrl}/eventos`,
        };
  },
  privateEventReceived: (v) =>
    v.locale === "en"
      ? {
          subject: "We received your private event request",
          html: layout(v, `Thanks, ${v.name}`, p(`We received your request for a ${esc(v.eventType.toLowerCase())} on ${esc(v.date)} for ${v.guests} guests. Our events team will contact you within one business day with a proposal.`)),
          text: `Thanks, ${v.name}. We received your request (${v.eventType}, ${v.date}, ${v.guests} guests). We'll contact you within one business day.`,
        }
      : {
          subject: "Recibimos tu solicitud de evento privado",
          html: layout(v, `Gracias, ${v.name}`, p(`Recibimos tu solicitud de ${esc(v.eventType.toLowerCase())} para el ${esc(v.date)} con ${v.guests} invitados. Nuestro equipo de eventos te contactará en máximo un día hábil con una propuesta.`)),
          text: `Gracias, ${v.name}. Recibimos tu solicitud (${v.eventType}, ${v.date}, ${v.guests} invitados). Te contactaremos en máximo un día hábil.`,
        },
  privateEventNotify: (v) => {
    const items: [string, string][] = [
      ["Tipo", v.eventType], ["Fecha", v.date], ["Invitados", String(v.guests)], ["Sede", v.location], ["Presupuesto", v.budget],
      ["Nombre", v.name], ["Empresa", v.company], ["Correo", v.email], ["Teléfono", v.phone], ["Mensaje", v.message],
    ];
    return {
      subject: `Nueva solicitud de evento privado: ${v.eventType} · ${v.date}`,
      html: layout({ ...v, locale: "es" }, "Nueva solicitud de evento privado", rows(items) + button(v.adminUrl, "Abrir en el panel")),
      text: `Nueva solicitud de evento privado\n${textRows(items)}\n${v.adminUrl}`,
    };
  },
  giftCard: (v) => {
    const en = v.locale === "en";
    const note = v.message ? `<p style="margin:0 0 18px;padding:14px 18px;background:#f6f1e7;border-radius:10px;font-style:italic;font-size:14px;line-height:1.6">«${esc(v.message)}»<br><span style="font-style:normal;color:#6b655c">— ${esc(v.from)}</span></p>` : "";
    return en
      ? {
          subject: `${v.from} sent you a ${v.restaurant} gift card`,
          html: layout(v, `${v.recipient}, you have a gift`, p(`${esc(v.from)} sent you a gift card to enjoy at ${esc(v.restaurant)}.`) + note + giftBox(v.restaurant, v.amount, v.code, "Gift card") + p(`Use it for dine-in, pickup or delivery orders. Valid until ${esc(v.expires)}; you can use it in several visits.`) + button(v.balanceUrl, "Check balance")),
          text: `${v.recipient}, ${v.from} sent you a ${v.restaurant} gift card for ${v.amount}.\n${v.message ? `"${v.message}"\n` : ""}Code: ${v.code}\nValid until ${v.expires}. Balance: ${v.balanceUrl}`,
        }
      : {
          subject: `${v.from} te regaló una tarjeta de ${v.restaurant}`,
          html: layout(v, `${v.recipient}, tienes un regalo`, p(`${esc(v.from)} te envió una tarjeta de regalo para disfrutar en ${esc(v.restaurant)}.`) + note + giftBox(v.restaurant, v.amount, v.code, "Tarjeta de regalo") + p(`Úsala en el restaurante, para recoger o a domicilio. Vence el ${esc(v.expires)} y puedes usarla en varias visitas hasta agotar el saldo.`) + button(v.balanceUrl, "Consultar saldo")),
          text: `${v.recipient}, ${v.from} te regaló una tarjeta de ${v.restaurant} por ${v.amount}.\n${v.message ? `«${v.message}»\n` : ""}Código: ${v.code}\nVence el ${v.expires}. Saldo: ${v.balanceUrl}`,
        };
  },
  giftCardReceipt: (v) => {
    const en = v.locale === "en";
    const sent = v.sentToRecipient
      ? en ? `We emailed it to ${esc(v.recipient)}${v.sendDate ? ` on ${esc(v.sendDate)}` : ""}.` : `Se la enviamos por correo a ${esc(v.recipient)}${v.sendDate ? ` el ${esc(v.sendDate)}` : ""}.`
      : en ? "Print this email or forward it: the code is all they need." : "Imprime este correo o reenvíalo: el código es todo lo que necesita.";
    return en
      ? {
          subject: `Your ${v.restaurant} gift card is ready`,
          html: layout(v, `Thanks, ${v.name}`, p(`Your gift card for ${esc(v.recipient)} is active. ${sent}`) + giftBox(v.restaurant, v.amount, v.code, "Gift card") + p(`Valid until ${esc(v.expires)}.`)),
          text: `Thanks, ${v.name}. Your gift card for ${v.recipient} (${v.amount}) is active. Code: ${v.code}. Valid until ${v.expires}.`,
        }
      : {
          subject: `Tu tarjeta de regalo de ${v.restaurant} está lista`,
          html: layout(v, `Gracias, ${v.name}`, p(`La tarjeta de regalo para ${esc(v.recipient)} quedó activa. ${sent}`) + giftBox(v.restaurant, v.amount, v.code, "Tarjeta de regalo") + p(`Vence el ${esc(v.expires)}.`)),
          text: `Gracias, ${v.name}. La tarjeta para ${v.recipient} (${v.amount}) quedó activa. Código: ${v.code}. Vence el ${v.expires}.`,
        };
  },
};
