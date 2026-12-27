import { expect, test } from "@playwright/test";
import { enDias, entrarAlPanel, persona } from "./ayudas";
import { API_URL } from "./entorno";

test("reserva por pasos, cambia la hora y cancela desde el enlace", async ({ page }) => {
  const who = persona("Laura Gómez");
  await page.goto("/reservas");
  await page.getByRole("button", { name: "4 personas" }).click();
  await page.getByLabel("Otra fecha").fill(enDias(20));
  await page.getByRole("button", { name: "Continuar" }).click();

  // Sin hora no se puede seguir.
  await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled();
  await page.getByRole("button", { name: "Terraza" }).click();
  await page.getByRole("button", { name: "19:30" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.getByRole("button", { name: "Confirmar reserva" }).click();
  await expect(page.getByText("Escribe un celular de 10 dígitos")).toBeVisible();
  await expect(page.getByText("Debes aceptar la política de datos")).toBeVisible();
  await page.getByLabel("Nombre completo").fill(who.name);
  await page.getByLabel("Celular").fill(who.phone);
  await page.locator("#g-email").fill(who.email);
  await page.getByRole("button", { name: "Cumpleaños" }).click();
  await page.locator("main").getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  await expect(page.getByRole("heading", { name: "¡Listo, Laura! Tu mesa está reservada" })).toBeVisible();
  await expect(page.getByRole("link", { name: /\.ics/ })).toHaveAttribute("href", /BEGIN%3AVCALENDAR/);

  await page.getByRole("link", { name: "Cambiar o cancelar" }).click();
  await page.waitForURL("**/reservas/gestionar?**");
  await page.getByRole("button", { name: "Cambiar la reserva" }).click();
  await page.getByRole("button", { name: "20:00" }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status").filter({ hasText: "guardamos los cambios" })).toBeVisible();
  await expect(page.locator("dd").filter({ hasText: /^20:00$/ })).toBeVisible();

  await page.getByRole("button", { name: "Cancelar la reserva" }).click();
  await page.getByRole("button", { name: "Sí, cancelar" }).click();
  await expect(page.getByText("Tu reserva quedó cancelada")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cambiar la reserva" })).toBeHidden();
});

test("sin cupo ofrece la lista de espera para esa hora", async ({ page, request }, info) => {
  // Un día por proyecto: escritorio y móvil corren a la vez sobre la misma base.
  const date = enDias(info.project.name === "movil" ? 31 : 30);
  const llenar = async (area: string, parties: number[]) => {
    for (const partySize of parties) {
      const { name, email, phone } = persona("Mesa Ocupada");
      const res = await request.post(`${API_URL}/reservations`, { data: { location: "chapinero", date, time: "13:00", partySize, area, name, email, phone, locale: "es", acceptPolicy: true } });
      // 409: ya estaba llena, en un reintento.
      expect([201, 409], await res.text()).toContain(res.status());
    }
  };
  await llenar("salon", [10, 10, 10, 10, 8]);
  await llenar("terraza", [8, 8, 8]);
  await llenar("barra", [3, 3, 3]);

  await page.goto("/reservas");
  await page.getByLabel("Otra fecha").fill(date);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: /^13:00, Lleno/ }).click();
  await expect(page.getByLabel("Hora deseada")).toHaveValue("13:00");
  const who = persona("Pedro Ruiz");
  await page.getByLabel("Nombre completo").fill(who.name);
  await page.getByLabel("Celular").fill(who.phone);
  await page.locator("main").getByRole("checkbox").check();
  await page.getByRole("button", { name: "Unirme a la lista" }).click();
  await expect(page.getByRole("heading", { name: "Estás en la lista de espera" })).toBeVisible();
  await expect(page.getByText(/Eres el número \d+ en la lista/)).toBeVisible();
});

test("en inglés, y el restaurante sienta la mesa desde el panel", async ({ page }) => {
  const who = persona("Emily Clark");
  await page.goto("/en/reservations");
  await page.getByLabel("Other date").fill(enDias(12));
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "6:00 pm" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Full name").fill(who.name);
  await page.getByLabel("Mobile phone").fill(who.phone);
  await page.locator("#g-email").fill(who.email);
  await page.locator("main").getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("heading", { name: "All set, Emily! Your table is booked" })).toBeVisible();

  await entrarAlPanel(page, "/admin/reservas");
  await page.getByLabel("Buscar").fill(who.email);
  await page.getByRole("button", { name: /Emily Clark/ }).click();
  const row = page.getByRole("listitem").filter({ hasText: who.email });
  await expect(row).toContainText("Confirmada");
  await row.getByRole("button", { name: "Sentar" }).click();
  await expect(row).toContainText("En mesa");
});
