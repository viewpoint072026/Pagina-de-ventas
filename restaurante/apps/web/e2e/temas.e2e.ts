import { expect, test, type Page } from "@playwright/test";
import { THEMES } from "../src/lib/themes";
import { pedirHamburguesa } from "./ayudas";

const PAGES = ["/", "/menu", "/plato/hamburguesa-lena", "/reservas", "/pedidos", "/eventos", "/eventos-privados", "/tarjetas-regalo", "/nosotros", "/galeria", "/resenas", "/sedes", "/contacto", "/ingresar", "/en"];

/** Lo que se sale de la pantalla (y no está en un carrusel) o un campo tan bajo que no se puede tocar. */
async function problemas() {
  await document.fonts.ready;
  const inCarousel = (el: Element) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (["auto", "scroll"].includes(getComputedStyle(p).overflowX)) return true;
    return false;
  };
  const found: string[] = [];
  const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (extra > 0) found.push(`la página mide ${extra}px de más`);
  for (const el of document.querySelectorAll<HTMLElement>("a, button, h1, h2, h3, input, select")) {
    const box = el.getBoundingClientRect();
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || box.width < 2 || el.closest("[aria-hidden=true]")) continue;
    const name = `${el.tagName.toLowerCase()} «${(el.textContent || el.getAttribute("placeholder") || el.getAttribute("aria-label") || "").trim().slice(0, 40)}»`;
    if (box.right > document.documentElement.clientWidth + 1 && !inCarousel(el)) found.push(`${name} se sale por la derecha`);
    if (el.matches("input.field, select.field") && box.height < 36) found.push(`${name} mide ${Math.round(box.height)}px de alto`);
  }
  return found;
}

async function revisarTemas(page: Page) {
  for (const theme of THEMES) {
    await page.locator("html").evaluate((el, t) => el.setAttribute("data-theme", t), theme);
    expect(await page.evaluate(problemas), `tema ${theme}`).toEqual([]);
  }
}

// El celular más angosto que todavía es común.
test.beforeEach(async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 740 });
});

// Los cuatro temas comparten componentes pero cambian letra, espaciado y formas: cada uno se revisa aparte.
for (const path of PAGES) {
  test(`${path} se ve completa en los cuatro temas`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await revisarTemas(page);
    expect(errors).toEqual([]);
  });
}

test("con un plato en el pedido, el pago y los botones se ven completos en los cuatro temas", async ({ page }) => {
  await pedirHamburguesa(page);
  await expect(page.getByRole("button", { name: "Confirmar pedido" })).toBeEnabled();
  await revisarTemas(page);
  await page.goto("/reservas");
  await expect(page.getByRole("link", { name: /Ordenar 1/ }).last()).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await revisarTemas(page);
});
