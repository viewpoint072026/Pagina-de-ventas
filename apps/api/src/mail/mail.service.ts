import { Global, Inject, Injectable, Logger, Module, type OnModuleInit } from "@nestjs/common";
import { CONFIG, type AppConfig } from "../config";
import { renderTemplate, type TemplateName, type TemplateVars } from "./templates";
import { ConsoleTransport, SmtpTransport, type MailTransport } from "./transports";

export type OutgoingMail = { to: string; template: TemplateName; subject: string; text: string; html: string };
type Vars<K extends TemplateName> = Omit<TemplateVars[K], "store" | "webUrl">;

export const MAIL_TRANSPORT = Symbol("MAIL_TRANSPORT");

export function createMailTransport(cfg: AppConfig): MailTransport {
  if (cfg.mail.driver === "smtp") return new SmtpTransport(cfg.mail.smtpUrl!);
  return new ConsoleTransport(cfg.env === "test");
}

/**
 * Correo transaccional. `send` nunca lanza: un fallo del proveedor se registra
 * y no rompe la compra ni el inicio de sesión. No hay que esperarlo.
 */
@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger("Mail");
  /** Últimos correos (solo fuera de producción): los usan las pruebas. */
  readonly outbox: OutgoingMail[] = [];

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  async onModuleInit() {
    this.logger.log(`Proveedor de correo: ${this.transport.name}`);
    if (this.transport.verify && !this.cfg.isProd) {
      await this.transport.verify().catch((e) => this.logger.warn(`No se pudo conectar al SMTP: ${(e as Error).message}`));
    }
  }

  send<K extends TemplateName>(to: string, template: K, vars: Vars<K>): Promise<boolean> {
    const r = renderTemplate(template, { ...vars, store: this.cfg.storeName, webUrl: this.cfg.webUrl } as TemplateVars[K]);
    if (!this.cfg.isProd) {
      this.outbox.push({ to, template, ...r });
      if (this.outbox.length > 50) this.outbox.shift();
    }
    return this.transport
      .deliver({ to, from: this.cfg.mail.from, replyTo: this.cfg.mail.replyTo, ...r, headers: { "X-Store-Template": template } })
      .then(() => true)
      .catch((e) => {
        this.logger.error(`Fallo al enviar "${template}" (${this.transport.name}): ${(e as Error).message}`);
        return false;
      });
  }
}

@Global()
@Module({
  providers: [{ provide: MAIL_TRANSPORT, inject: [CONFIG], useFactory: createMailTransport }, MailService],
  exports: [MailService],
})
export class MailModule {}
