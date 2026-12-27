import { createHash, randomUUID } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { ADMIN, API_URL, WOMPI } from "./entorno";

/** Fecha de Bogotá dentro de `days` días, YYYY-MM-DD. */
export const enDias = (days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(Date.now() + days * 86_400_000));

let n = 0;
/** Persona distinta en cada llamada, también entre procesos. */
export function persona(name: string) {
  const id = `${process.pid}${n++}`;
  return { name, email: `navegador${id}@example.com`, phone: `300${id.slice(-7).padStart(7, "1")}` };
}

export async function entrarAlPanel(page: Page, path: string) {
  await page.goto(`/admin/ingresar?next=${encodeURIComponent(path)}`);
  await page.getByLabel("Correo").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(`**${path}`);
}

/** Agrega la hamburguesa de la casa con sus opciones obligatorias y pasa al pago. */
export async function pedirHamburguesa(page: Page, { recoger = false } = {}) {
  await page.goto("/pedidos");
  await page.getByRole("button", { name: recoger ? "Recoger" : "Domicilio", exact: true }).click();
  await page.getByRole("button", { name: "Agregar Hamburguesa Leña" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Medio", { exact: true }).check();
  await dialog.getByLabel("Papas rústicas").check();
  await dialog.getByLabel("Tocineta").check();
  await dialog.getByRole("button", { name: /^Agregar ·/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Agregamos Hamburguesa Leña")).toBeVisible();
  // En el celular el pedido se abre desde la barra fija; en escritorio, desde el resumen.
  await page.locator('a[href="/pedidos/pagar"]:visible').last().click();
  await page.waitForURL("**/pedidos/pagar");
}

export async function llenarDatos(page: Page, who: ReturnType<typeof persona>) {
  await page.getByLabel("Nombre", { exact: true }).fill(who.name);
  await page.getByLabel("Celular").fill(who.phone);
  await page.locator('main input[type="email"][required]').fill(who.email);
  await page.getByLabel(/Acepto el tratamiento de mis datos/).check();
}

/** Notificación firmada como la que envía Wompi a la API. */
export async function notificarWompi(request: APIRequestContext, reference: string, cents: number, status: "APPROVED" | "DECLINED") {
  const id = `tx-${randomUUID()}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const checksum = createHash("sha256").update(`${id}${status}${cents}${timestamp}${WOMPI.eventsSecret}`).digest("hex");
  const res = await request.post(`${API_URL}/payments/webhooks/wompi`, {
    data: {
      event: "transaction.updated",
      data: { transaction: { id, reference, status, amount_in_cents: cents } },
      signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum },
      timestamp,
    },
  });
  expect(res.ok()).toBe(true);
}

/** Reemplaza la página de Wompi: devuelve los datos con los que el sitio la abrió. */
export async function pagarEnWompi(page: Page, open: () => Promise<void>) {
  await page.route("https://checkout.wompi.co/**", (r) => r.fulfill({ contentType: "text/html", body: "<h1>Wompi de prueba</h1>" }));
  await open();
  await page.waitForURL("https://checkout.wompi.co/**");
  const q = new URL(page.url()).searchParams;
  return { reference: q.get("reference")!, cents: Number(q.get("amount-in-cents")), back: q.get("redirect-url")! };
}
