/**
 * Crea (o promueve) una cuenta de administrador.
 *   npm run create-admin -w @restaurante/api -- admin@tu-dominio.co 'ClaveSegura123' Nombre Apellido
 */
import "reflect-metadata";
import { existsSync } from "fs";
if (existsSync(".env")) process.loadEnvFile(".env");
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";
import { ARGON_OPTS } from "../auth/auth.service";
import { PASSWORD_RULE } from "../auth/dto";

async function main() {
  const [email, password, firstName = "Admin", lastName = "Casa Leña"] = process.argv.slice(2);
  if (!email || !password) throw new Error("Uso: create-admin <email> <contraseña> [nombre] [apellido]");
  if (!PASSWORD_RULE.test(password)) throw new Error("La contraseña debe tener mínimo 8 caracteres con letras y números");
  const prisma = new PrismaClient();
  const passwordHash = await argon2.hash(password, ARGON_OPTS);
  const u = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), passwordHash, firstName, lastName, role: "ADMIN" },
    update: { role: "ADMIN", passwordHash, status: "ACTIVE" },
  });
  console.log(`Administrador listo: ${u.email}`);
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
