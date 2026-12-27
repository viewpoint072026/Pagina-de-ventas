/** Recorre la página instalada con Edge, como la persona: inicio, carta, reservas y panel. Guarda capturas. */
import { chromium, expect } from "@playwright/test";
import fs from "node:fs";

const carpeta = new URL("./capturas/", import.meta.url);
fs.mkdirSync(carpeta, { recursive: true });
const foto = (page, nombre) => page.screenshot({ path: new URL(`${nombre}.png`, carpeta).pathname.replace(/^\/(\w:)/, "$1") });

const navegador = await chromium.launch({ channel: "msedge" });
const page = await navegador.newPage({ viewport: { width: 1280, height: 800 }, locale: "es-CO" });
await page.goto("http://localhost:3001/");
await expect(page.locator("h1").first()).toBeVisible();
// Foto real del sitio: pasa por sharp y por el internet del computador.
await expect.poll(() => page.evaluate(() => [...document.images].some((i) => i.complete && i.naturalWidth > 0)), { timeout: 20_000 }).toBe(true);
await foto(page, "inicio");
await page.goto("http://localhost:3001/menu");
await expect(page.getByText("Hamburguesa Leña").first()).toBeVisible();
await foto(page, "carta");
await page.goto("http://localhost:3001/reservas");
await expect(page.getByText("Chapinero").first()).toBeVisible();
await foto(page, "reservas");
await page.goto("http://localhost:3001/admin");
await page.locator('input[type="email"]').fill("admin@casalena.example.co");
await page.locator('input[type="password"]').fill("CasaLena2026");
await page.locator('input[type="password"]').press("Enter");
await expect(page.getByRole("link", { name: /Pedidos/ }).first()).toBeVisible({ timeout: 20_000 });
await page.waitForTimeout(2000);
await foto(page, "panel");
await navegador.close();
console.log("La página, la carta, las reservas y el panel funcionan.");
