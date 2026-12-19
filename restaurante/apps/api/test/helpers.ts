import "reflect-metadata";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/bootstrap";
import { MailService } from "../src/mail/mail.service";
import { PrismaService } from "../src/prisma/prisma.service";
import { seed } from "../src/scripts/seed";

process.env.NODE_ENV = "test";
if (!/\/[^/?]+_test(\?|$)/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("DATABASE_URL debe apuntar a una base de datos de prueba (nombre terminado en _test)");
}
process.env.JWT_ACCESS_SECRET ??= "test-secret-test-secret-test-secret-1234";

export type Ctx = { app: INestApplication; prisma: PrismaService; mail: MailService; http: () => ReturnType<typeof request> };

/** Vacía todas las tablas de la aplicación (no toca la tabla de migraciones de Prisma). */
export async function truncateAll(prisma: PrismaService) {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} CASCADE`);
}

/** Levanta la API completa sobre la base de prueba, limpia y con el contenido demo. */
export async function boot(opts: { seed?: boolean } = {}): Promise<Ctx> {
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = mod.createNestApplication({ bodyParser: false });
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  await truncateAll(prisma);
  if (opts.seed !== false) await seed(prisma, { quiet: true });
  return { app, prisma, mail: app.get(MailService), http: () => request(app.getHttpServer()) };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

let n = 0;
export async function signup(ctx: Ctx, opts: { admin?: boolean; email?: string; locale?: "es" | "en" } = {}) {
  const email = opts.email ?? `cliente${Date.now()}${n++}@example.com`;
  const res = await ctx.http().post("/auth/register").send({ email, password: "ClaveSegura123", firstName: "Ana", lastName: "Pérez", acceptTerms: true, locale: opts.locale });
  if (res.status !== 201) throw new Error(`registro falló: ${res.status} ${JSON.stringify(res.body)}`);
  let token = res.body.accessToken as string;
  if (opts.admin) {
    await ctx.prisma.user.update({ where: { id: res.body.user.id }, data: { role: "ADMIN" } });
    const login = await ctx.http().post("/auth/login").send({ email, password: "ClaveSegura123" });
    token = login.body.accessToken;
  }
  return { id: res.body.user.id as string, email, token };
}

/** Los correos se envían sin esperar (no frenan la respuesta): espera a que llegue el último que cumpla la condición. */
export async function lastMail(ctx: Ctx, match: (m: MailService["outbox"][number]) => boolean, timeoutMs = 3000) {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const m = [...ctx.mail.outbox].reverse().find(match);
    if (m) return m;
    if (Date.now() > until) throw new Error("No llegó el correo esperado");
    await new Promise((r) => setTimeout(r, 20));
  }
}
