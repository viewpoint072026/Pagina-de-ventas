/**
 * Correos de reservas y lista de espera (tarea 4), en español e inglés según el idioma del cliente.
 * Se suman a las plantillas generales en templates.ts.
 */
import { button, esc, layout, p, type MailBase } from "./templates";

export type ReservationMail = MailBase & {
  name: string;
  code: string;
  /** Fecha larga ya formateada en el idioma del cliente («sábado 19 de diciembre»). */
  date: string;
  time: string;
  partySize: number;
  area: string | null;
  location: string;
  address: string;
  manageUrl: string;
  whatsappUrl: string | null;
};
export type WaitlistMail = MailBase & { name: string; date: string; time: string; partySize: number; location: string; bookUrl: string };

export type ReservationTemplateVars = {
  reservationConfirmed: ReservationMail;
  reservationChanged: ReservationMail;
  reservationCancelled: ReservationMail & { byRestaurant: boolean };
  reservationReminder: ReservationMail;
  waitlistJoined: WaitlistMail;
  waitlistTableReady: WaitlistMail;
};

type Rendered = { subject: string; html: string; text: string };

function details(v: ReservationMail) {
  const en = v.locale === "en";
  const rows: [string, string][] = [
    [en ? "Code" : "Código", v.code],
    [en ? "Date" : "Fecha", v.date],
    [en ? "Time" : "Hora", v.time],
    [en ? "Guests" : "Personas", String(v.partySize)],
    ...(v.area ? ([[en ? "Area" : "Zona", v.area]] as [string, string][]) : []),
    [en ? "Location" : "Sede", `${v.location} · ${v.address}`],
  ];
  const html = `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:6px 0 18px;border:1px solid #e6dccb;border-radius:10px">${rows
    .map(([k, val]) => `<tr><td style="padding:9px 14px;font-size:13px;color:#6b655c;width:110px">${esc(k)}</td><td style="padding:9px 14px;font-size:14px;font-weight:600">${esc(val)}</td></tr>`)
    .join("")}</table>`;
  const text = rows.map(([k, val]) => `${k}: ${val}`).join("\n");
  return { html, text };
}

const whatsapp = (v: ReservationMail) =>
  v.whatsappUrl ? p(v.locale === "en" ? `Questions? <a href="${esc(v.whatsappUrl)}" style="color:#c4622d">Write to us on WhatsApp</a>.` : `¿Dudas? <a href="${esc(v.whatsappUrl)}" style="color:#c4622d">Escríbenos por WhatsApp</a>.`) : "";

function reservation(v: ReservationMail, kind: "confirmed" | "changed" | "reminder"): Rendered {
  const en = v.locale === "en";
  const d = details(v);
  const title = {
    confirmed: en ? "Your table is booked" : "Tu mesa está reservada",
    changed: en ? "Your booking was updated" : "Tu reserva cambió",
    reminder: en ? "See you soon" : "Te esperamos pronto",
  }[kind];
  const intro = {
    confirmed: en ? `Hi, ${esc(v.name)}. We're expecting you. These are the details of your booking:` : `Hola, ${esc(v.name)}. Te esperamos. Estos son los datos de tu reserva:`,
    changed: en ? `Hi, ${esc(v.name)}. We saved the changes. This is your booking now:` : `Hola, ${esc(v.name)}. Guardamos los cambios. Así queda tu reserva:`,
    reminder: en ? `Hi, ${esc(v.name)}. A quick reminder of your booking:` : `Hola, ${esc(v.name)}. Te recordamos tu reserva:`,
  }[kind];
  const hold = en ? "We hold the table for 15 minutes after the booked time." : "Guardamos la mesa 15 minutos después de la hora reservada.";
  const subject = {
    confirmed: en ? `Booking confirmed · ${v.date}, ${v.time}` : `Reserva confirmada · ${v.date}, ${v.time}`,
    changed: en ? `Booking updated · ${v.date}, ${v.time}` : `Reserva actualizada · ${v.date}, ${v.time}`,
    reminder: en ? `Reminder: your table at ${v.restaurant}, ${v.time}` : `Recordatorio: tu mesa en ${v.restaurant}, ${v.time}`,
  }[kind];
  const manage = en ? "Change or cancel" : "Cambiar o cancelar";
  return {
    subject,
    html: layout(v, title, p(intro) + d.html + p(hold) + button(v.manageUrl, manage) + whatsapp(v)),
    text: `${intro.replace(/<[^>]+>/g, "")}\n\n${d.text}\n\n${hold}\n${manage}: ${v.manageUrl}`,
  };
}

export const reservationTemplates: { [K in keyof ReservationTemplateVars]: (v: ReservationTemplateVars[K]) => Rendered } = {
  reservationConfirmed: (v) => reservation(v, "confirmed"),
  reservationChanged: (v) => reservation(v, "changed"),
  reservationReminder: (v) => reservation(v, "reminder"),
  reservationCancelled: (v) => {
    const en = v.locale === "en";
    const d = details(v);
    const intro = v.byRestaurant
      ? en
        ? `Hi, ${esc(v.name)}. We're sorry: we had to cancel your booking. Reply on WhatsApp and we'll help you find another time.`
        : `Hola, ${esc(v.name)}. Lo sentimos: tuvimos que cancelar tu reserva. Escríbenos por WhatsApp y te ayudamos a buscar otro horario.`
      : en
        ? `Hi, ${esc(v.name)}. Your booking was cancelled. We hope to see you another time.`
        : `Hola, ${esc(v.name)}. Tu reserva quedó cancelada. Esperamos verte en otra ocasión.`;
    const again = en ? "Book again" : "Reservar de nuevo";
    const bookUrl = v.webUrl + (en ? "/en/reservations" : "/reservas");
    return {
      subject: en ? `Booking cancelled · ${v.date}, ${v.time}` : `Reserva cancelada · ${v.date}, ${v.time}`,
      html: layout(v, en ? "Booking cancelled" : "Reserva cancelada", p(intro) + d.html + button(bookUrl, again) + whatsapp(v)),
      text: `${intro}\n\n${d.text}\n\n${again}: ${bookUrl}`,
    };
  },
  waitlistJoined: (v) => {
    const en = v.locale === "en";
    const intro = en
      ? `Hi, ${esc(v.name)}. You're on the waitlist for ${v.partySize} on ${esc(v.date)} around ${v.time} at ${esc(v.location)}. If a table opens up we'll let you know by email or WhatsApp.`
      : `Hola, ${esc(v.name)}. Quedaste en la lista de espera para ${v.partySize} personas el ${esc(v.date)} cerca de las ${v.time} en ${esc(v.location)}. Si se libera una mesa te avisamos por correo o WhatsApp.`;
    return {
      subject: en ? "You're on the waitlist" : "Estás en la lista de espera",
      html: layout(v, en ? "You're on the waitlist" : "Estás en la lista de espera", p(intro) + p(en ? "Being on the list doesn't guarantee a table." : "Estar en la lista no garantiza la mesa.")),
      text: intro.replace(/<[^>]+>/g, ""),
    };
  },
  waitlistTableReady: (v) => {
    const en = v.locale === "en";
    const intro = en
      ? `Hi, ${esc(v.name)}. Good news: a table for ${v.partySize} opened up on ${esc(v.date)} around ${v.time} at ${esc(v.location)}. Book it soon, it goes to whoever confirms first.`
      : `Hola, ${esc(v.name)}. Buenas noticias: se liberó una mesa para ${v.partySize} personas el ${esc(v.date)} cerca de las ${v.time} en ${esc(v.location)}. Resérvala pronto: queda para quien confirme primero.`;
    const cta = en ? "Book now" : "Reservar ahora";
    return {
      subject: en ? "A table opened up for you" : "Se liberó una mesa para ti",
      html: layout(v, en ? "A table opened up" : "Se liberó una mesa", p(intro) + button(v.bookUrl, cta)),
      text: `${intro}\n${cta}: ${v.bookUrl}`,
    };
  },
};
