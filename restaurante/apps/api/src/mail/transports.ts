import { Logger } from "@nestjs/common";
import { createTransport, type Transporter } from "nodemailer";

export type Envelope = {
  to: string;
  from: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  /** Cabeceras extra (p. ej. etiquetas del proveedor). */
  headers?: Record<string, string>;
};

/** Adaptador de envío. Cambiar de proveedor = otra implementación de esta interfaz. */
export interface MailTransport {
  readonly name: string;
  deliver(mail: Envelope): Promise<{ messageId?: string }>;
  verify?(): Promise<void>;
}

/** Desarrollo y pruebas: escribe el correo en consola (texto plano), no envía nada. */
export class ConsoleTransport implements MailTransport {
  readonly name = "console";
  private readonly logger = new Logger("Mail");
  constructor(private readonly quiet = false) {}

  async deliver(m: Envelope) {
    if (!this.quiet) this.logger.log(`→ ${m.to} · ${m.subject}\n${m.text}`);
    return {};
  }
}

/**
 * SMTP genérico (nodemailer). Sirve para cualquier proveedor con SMTP
 * (Amazon SES, Postal autoalojado, Mailgun, etc.) y para Mailpit en local.
 * SMTP_URL: smtp://usuario:clave@host:587 o smtps://usuario:clave@host:465
 */
export class SmtpTransport implements MailTransport {
  readonly name = "smtp";
  private readonly tx: Transporter;

  constructor(url: string) {
    this.tx = createTransport({ url, pool: true, maxConnections: 5 } as Parameters<typeof createTransport>[0]);
  }

  async deliver(m: Envelope) {
    const info = await this.tx.sendMail({
      from: m.from,
      to: m.to,
      replyTo: m.replyTo,
      subject: m.subject,
      html: m.html,
      text: m.text,
      headers: m.headers,
    });
    return { messageId: info.messageId };
  }

  async verify() {
    await this.tx.verify();
  }
}
