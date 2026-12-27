import { expect, test } from "@playwright/test";
import { entrarAlPanel, llenarDatos, notificarWompi, pagarEnWompi, pedirHamburguesa, persona } from "./ayudas";

test("domicilio contra entrega: del carrito a «entregado» en el tablero", async ({ page, context }) => {
  const who = persona("Camila Torres");
  await pedirHamburguesa(page);
  await page.getByLabel("Barrio").selectOption("Rosales");
  await page.getByLabel("Dirección", { exact: true }).fill("Calle 70 # 5-30");
  await llenarDatos(page, who);
  await page.getByRole("radio", { name: /Contra entrega/ }).check();
  // 34.000 de la hamburguesa + 4.000 de tocineta + 4.900 de domicilio.
  await expect(page.getByRole("complementary", { name: "Tu pedido" })).toContainText(/42\.900/);
  await page.getByRole("button", { name: "Confirmar pedido" }).click();

  await page.waitForURL("**/pedidos/seguimiento?**");
  await expect(page.getByRole("heading", { name: "Gracias, Camila" })).toBeVisible();
  await expect(page.getByText("Pagas al recibir")).toBeVisible();
  const number = (await page.getByText(/^Pedido \S+$/).innerText()).replace("Pedido ", "");

  const panel = await context.newPage();
  await entrarAlPanel(panel, "/admin/pedidos");
  const card = panel.getByRole("article").filter({ hasText: number });
  await expect(card).toContainText("Tocineta");
  for (const [button, column] of [["Preparar", "En preparación"], ["Listo", "Listos"], ["Enviar", "En camino"]]) {
    await card.getByRole("button", { name: button, exact: true }).click();
    await expect(panel.getByRole("region", { name: column }).getByText(number)).toBeVisible();
  }
  await page.reload();
  await expect(page.locator('[aria-current="step"]')).toContainText("En camino");
  await expect(page.getByRole("button", { name: "Cancelar pedido" })).toBeHidden();

  await card.getByRole("button", { name: "Entregado", exact: true }).click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "¡Buen provecho!" })).toBeVisible();
});

test("pago en línea: rechazado, reintento y aprobado", async ({ page, request }) => {
  await pedirHamburguesa(page, { recoger: true });
  await llenarDatos(page, persona("Andrés Mejía"));
  await page.getByRole("radio", { name: /Wompi/ }).check();
  const first = await pagarEnWompi(page, () => page.getByRole("button", { name: /^Pagar \$/ }).click());
  expect(first.cents).toBe(3_800_000);

  await notificarWompi(request, first.reference, first.cents, "DECLINED");
  await page.goto(first.back);
  await expect(page.getByRole("heading", { name: "El pago no pasó" })).toBeVisible();

  await page.getByRole("radio", { name: /Wompi/ }).check();
  const second = await pagarEnWompi(page, () => page.getByRole("button", { name: "Pagar mi pedido" }).click());
  expect(second.reference).not.toBe(first.reference);
  await page.goto(second.back);
  await expect(page.getByRole("heading", { name: "Estamos esperando tu pago" })).toBeVisible();
  await notificarWompi(request, second.reference, second.cents, "APPROVED");
  // Sin recargar: la página consulta sola.
  await expect(page.getByRole("heading", { name: "Gracias, Andrés" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Pagado", { exact: true })).toBeVisible();
});

test("programado, con cupón y propina, y el cliente lo cancela", async ({ page }) => {
  await pedirHamburguesa(page, { recoger: true });
  await page.getByRole("radio", { name: /^Programar/ }).check();
  await page.getByLabel("Día", { exact: true }).selectOption({ index: 1 });
  await llenarDatos(page, persona("Sofía Rincón"));
  await page.getByRole("button", { name: "10 %" }).click();
  const pago = page.getByRole("region", { name: "Pago" });
  await page.getByLabel("Cupón").fill("noexiste");
  await pago.getByRole("button", { name: "Aplicar" }).first().click();
  await expect(page.getByLabel("Cupón")).toHaveAttribute("aria-invalid", "true");
  await pago.getByRole("button", { name: "Quitar" }).click();
  await page.getByLabel("Cupón").fill("recogeentienda");
  await pago.getByRole("button", { name: "Aplicar" }).first().click();
  await expect(page.getByText("Cupón aplicado")).toBeVisible();
  await page.getByRole("radio", { name: /Pagar al recoger/ }).check();
  await page.getByRole("button", { name: "Confirmar pedido" }).click();

  await page.waitForURL("**/pedidos/seguimiento?**");
  await expect(page.getByText("Descuento")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar pedido" }).click();
  await page.getByRole("button", { name: "Sí, cancelar" }).click();
  await expect(page.getByRole("heading", { name: "Pedido cancelado" })).toBeVisible();
});

test("el pedido también se puede enviar por WhatsApp", async ({ page }) => {
  await pedirHamburguesa(page, { recoger: true });
  const link = page.getByRole("link", { name: "Mejor lo pido por WhatsApp" });
  await expect(link).toHaveAttribute("href", /Hamburguesa%20Le%C3%B1a/);
  await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\/573001234567/);
});
