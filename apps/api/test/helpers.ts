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

/** Levanta la API completa sobre la base de prueba, limpia y con el catálogo demo. */
export async function boot(): Promise<Ctx> {
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = mod.createNestApplication({ bodyParser: false });
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  await prisma.$executeRawUnsafe(
    'TRUNCATE "OrderEvent", "OrderItem", "Order", "Favorite", "Review", "Address", "PasswordResetToken", "Session", "User", "ProductVariant", "ProductImage", "Product", "Coupon", "Category", "Brand", "Collection", "NewsletterSubscriber", "ContactMessage" CASCADE',
  );
  await seed(prisma, { quiet: true });
  return { app, prisma, mail: app.get(MailService), http: () => request(app.getHttpServer()) };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

let n = 0;
export async function signup(ctx: Ctx, opts: { admin?: boolean; email?: string } = {}) {
  const email = opts.email ?? `cliente${Date.now()}${n++}@example.com`;
  const res = await ctx.http().post("/auth/register").send({ email, password: "ClaveSegura123", firstName: "Ana", lastName: "Pérez", acceptTerms: true });
  if (res.status !== 201) throw new Error(`registro falló: ${res.status} ${JSON.stringify(res.body)}`);
  let token = res.body.accessToken as string;
  if (opts.admin) {
    await ctx.prisma.user.update({ where: { id: res.body.user.id }, data: { role: "ADMIN" } });
    const login = await ctx.http().post("/auth/login").send({ email, password: "ClaveSegura123" });
    token = login.body.accessToken;
  }
  return { id: res.body.user.id as string, email, token };
}

/** Variante con stock de un producto activo cualquiera. */
export async function variantWithStock(ctx: Ctx, minStock = 5) {
  const v = await ctx.prisma.productVariant.findFirst({ where: { stock: { gte: minStock }, product: { status: "ACTIVE" } }, include: { product: true }, orderBy: { sku: "asc" } });
  if (!v) throw new Error("sin variantes con stock");
  return v;
}

export const CUSTOMER = { email: "comprador@example.com", firstName: "Laura", lastName: "Gómez", phone: "3001234567", documentType: "CC", documentNumber: "1020304050" };
export const ADDRESS = { line1: "Calle 93 #11-27 Apto 502", city: "Bogotá", department: "Bogotá D.C." };
