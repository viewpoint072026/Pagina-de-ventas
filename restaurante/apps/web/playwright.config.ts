import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { ADMIN, API_URL, WEB_URL, WOMPI } from "./e2e/entorno";

/**
 * Pruebas de navegador: levantan la API y el sitio compilados, con su propia base de datos y puertos,
 * y recorren reservas y pedidos como lo haría un cliente. Ver «Pruebas» en el README.
 */
const root = path.join(__dirname, "../..");
const databaseUrl = process.env.E2E_DATABASE_URL ?? "postgresql://restaurante:restaurante@localhost:5433/restaurante_navegador_test?schema=public";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.e2e.ts",
  outputDir: "./test-results",
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: WEB_URL, locale: "es-CO", timezoneId: "America/Bogota", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "movil", use: { ...devices["Pixel 7"] } },
  ],
  // En orden: el sitio se compila con la API ya respondiendo.
  webServer: [
    {
      cwd: root,
      command: "npm run build -w @restaurante/api && npm run prisma:deploy -w @restaurante/api && npm run e2e:prepare -w @restaurante/api && node apps/api/dist/main.js",
      url: `${API_URL}/health`,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      env: {
        NODE_ENV: "test",
        PORT: new URL(API_URL).port,
        DATABASE_URL: databaseUrl,
        WEB_ORIGIN: WEB_URL,
        API_PUBLIC_URL: API_URL,
        JWT_ACCESS_SECRET: "navegador-navegador-navegador-navegador",
        MAIL_DRIVER: "console",
        WOMPI_PUBLIC_KEY: WOMPI.publicKey,
        WOMPI_INTEGRITY_SECRET: WOMPI.integritySecret,
        WOMPI_EVENTS_SECRET: WOMPI.eventsSecret,
        E2E_ADMIN_EMAIL: ADMIN.email,
        E2E_ADMIN_PASSWORD: ADMIN.password,
      },
    },
    {
      cwd: __dirname,
      // Sin las respuestas de la API que guardó una compilación anterior: la base es nueva y sus ids cambiaron.
      command: `node -e "fs.rmSync('.next/cache/fetch-cache',{recursive:true,force:true})" && npm run build && npx next start -p ${new URL(WEB_URL).port}`,
      url: WEB_URL,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
      env: { NODE_ENV: "production", NEXT_PUBLIC_API_URL: API_URL, API_INTERNAL_URL: API_URL, NEXT_PUBLIC_SITE_URL: WEB_URL },
    },
  ],
});
