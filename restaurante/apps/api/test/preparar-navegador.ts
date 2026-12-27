/**
 * Deja lista la base de las pruebas de navegador (apps/web/e2e): la vacía, carga el contenido demo,
 * crea el administrador y abre las sedes a toda hora, para que las pruebas no dependan de la hora en que corren.
 *   npm run e2e:prepare -w @restaurante/api
 * Borra todo lo que haya: helpers.ts exige que el nombre de la base termine en _test.
 */
import "reflect-metadata";
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";
import { ARGON_OPTS } from "../src/auth/auth.service";
import { seed } from "../src/scripts/seed";
import { truncateAll } from "./helpers";

async function main() {
  const { E2E_ADMIN_EMAIL: email, E2E_ADMIN_PASSWORD: password } = process.env;
  if (!email || !password) throw new Error("Faltan E2E_ADMIN_EMAIL y E2E_ADMIN_PASSWORD");
  const prisma = new PrismaClient();
  await truncateAll(prisma as Parameters<typeof truncateAll>[0]);
  await seed(prisma, { quiet: true });
  await prisma.user.create({ data: { email, passwordHash: await argon2.hash(password, ARGON_OPTS), firstName: "Ana", lastName: "Admin", role: "ADMIN" } });
  const locations = await prisma.location.findMany();
  await prisma.specialDay.deleteMany();
  await prisma.openingHours.deleteMany();
  await prisma.openingHours.createMany({
    data: locations.flatMap((l) => [0, 1, 2, 3, 4, 5, 6].flatMap((dayOfWeek) => [
      { locationId: l.id, dayOfWeek, open: "00:00", close: "12:00" },
      { locationId: l.id, dayOfWeek, open: "11:00", close: "02:00" },
    ])),
  });
  await prisma.menuCategory.updateMany({ data: { services: [] } });
  await prisma.dish.updateMany({ data: { services: [] } });
  await prisma.$disconnect();
  console.log("Base de pruebas de navegador lista.");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
