import { ADDRESS, CUSTOMER, boot, bearer, signup, variantWithStock, type Ctx } from "./helpers";

describe("Catálogo, carrito y pedidos (e2e)", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
  });
  afterAll(async () => ctx.app.close());

  const order = (items: { variantId: string; quantity: number }[], extra: Record<string, unknown> = {}) =>
    ctx.http().post("/orders").send({ items, customer: CUSTOMER, address: ADDRESS, shippingMethod: "STANDARD", paymentMethod: "COD", acceptTerms: true, ...extra });

  describe("catálogo", () => {
    it("lista productos demo con filtros y orden", async () => {
      const all = await ctx.http().get("/catalog/products?porPagina=48");
      expect(all.status).toBe(200);
      expect(all.body.total).toBeGreaterThanOrEqual(40);
      expect(all.body.items[0]).toEqual(expect.objectContaining({ slug: expect.any(String), price: expect.any(Number), isDemo: true }));

      const cheap = await ctx.http().get("/catalog/products?orden=precio-asc&porPagina=10");
      const prices = cheap.body.items.map((p: { price: number }) => p.price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));

      const women = await ctx.http().get("/catalog/products?genero=mujer&porPagina=48");
      expect(women.body.items.every((p: { gender: string }) => p.gender === "MUJER" || p.gender === "UNISEX")).toBe(true);

      const range = await ctx.http().get("/catalog/products?min=100000&max=200000");
      expect(range.body.items.every((p: { price: number }) => p.price >= 100000 && p.price <= 200000)).toBe(true);
    });

    it("busca con sinónimos en español y sugiere", async () => {
      const r = await ctx.http().get("/catalog/products?q=chaqueta");
      expect(r.body.total).toBeGreaterThan(0);
      const s = await ctx.http().get("/catalog/suggest?q=jean");
      expect(s.status).toBe(200);
      expect(s.body.products.length).toBeGreaterThan(0);
    });

    it("muestra el detalle con variantes y no expone productos en borrador", async () => {
      const p = await ctx.prisma.product.findFirstOrThrow({ where: { status: "ACTIVE" } });
      const d = await ctx.http().get(`/catalog/products/${p.slug}`);
      expect(d.status).toBe(200);
      expect(d.body.product.variants.length).toBeGreaterThan(0);
      expect(d.body.related).toBeDefined();

      await ctx.prisma.product.update({ where: { id: p.id }, data: { status: "DRAFT" } });
      expect((await ctx.http().get(`/catalog/products/${p.slug}`)).status).toBe(404);
      await ctx.prisma.product.update({ where: { id: p.id }, data: { status: "ACTIVE" } });
    });
  });

  describe("carrito", () => {
    it("calcula precios en el servidor, aplica cupones y envío gratis", async () => {
      const v = await variantWithStock(ctx);
      const q = await ctx.http().post("/cart/quote").send({ items: [{ variantId: v.id, quantity: 1 }] });
      expect(q.status).toBe(200);
      expect(q.body.subtotal).toBe(v.product.price);

      const qty = Math.ceil(260_000 / v.product.price);
      const big = await ctx.http().post("/cart/quote").send({ items: [{ variantId: v.id, quantity: Math.min(qty, v.stock) }], couponCode: "bienvenida10" });
      expect(big.body.coupon.valid).toBe(true);
      expect(big.body.discount).toBe(Math.round(big.body.subtotal * 0.1));
      if (big.body.subtotal - big.body.discount >= 250_000) expect(big.body.shipping).toBe(0);

      const bad = await ctx.http().post("/cart/quote").send({ items: [{ variantId: v.id, quantity: 1 }], couponCode: "NOEXISTE" });
      expect(bad.body.coupon.valid).toBe(false);
      expect(bad.body.discount).toBe(0);
    });

    it("marca las líneas que superan el stock disponible", async () => {
      const v = await variantWithStock(ctx, 1);
      await ctx.prisma.productVariant.update({ where: { id: v.id }, data: { stock: 2 } });
      const q = await ctx.http().post("/cart/quote").send({ items: [{ variantId: v.id, quantity: 5 }] });
      const line = q.body.lines[0];
      expect(line.stock).toBe(2);
      expect(line.issue).toBe("insufficient_stock");
    });
  });

  describe("pedidos", () => {
    it("crea un pedido contra entrega, reserva stock y permite verlo con el enlace secreto", async () => {
      const v = await variantWithStock(ctx, 5);
      const res = await order([{ variantId: v.id, quantity: 2 }]);
      expect(res.status).toBe(201);
      expect(res.body.order.number).toMatch(/^NA-\d{6}-[A-Z0-9]{4}$/);
      expect(res.body.order.total).toBe(res.body.order.subtotal + res.body.order.shippingCost - res.body.order.discount);
      expect(res.body.payment).toEqual({ type: "none" });
      expect(res.body.order.accessTokenHash).toBeUndefined();

      const after = await ctx.prisma.productVariant.findUniqueOrThrow({ where: { id: v.id } });
      expect(after.stock).toBe(v.stock - 2);

      const view = await ctx.http().get(`/orders/${res.body.order.number}?token=${res.body.token}`);
      expect(view.status).toBe(200);
      const wrong = await ctx.http().get(`/orders/${res.body.order.number}?token=${"x".repeat(40)}`);
      expect(wrong.status).toBe(404);
      expect(ctx.mail.outbox.some((m) => m.template === "orderConfirmation" && m.to === CUSTOMER.email)).toBe(true);
    });

    it("rechaza pedidos sin stock suficiente y no descuenta nada", async () => {
      const v = await variantWithStock(ctx, 1);
      await ctx.prisma.productVariant.update({ where: { id: v.id }, data: { stock: 1 } });
      const res = await order([{ variantId: v.id, quantity: 3 }]);
      expect(res.status).toBe(409);
      expect((await ctx.prisma.productVariant.findUniqueOrThrow({ where: { id: v.id } })).stock).toBe(1);
    });

    it("no acepta métodos de pago sin configurar", async () => {
      const v = await variantWithStock(ctx);
      const res = await order([{ variantId: v.id, quantity: 1 }], { paymentMethod: "WOMPI" });
      expect(res.status).toBe(400);
    });

    it("aplica el cupón y cuenta su uso", async () => {
      const v = await variantWithStock(ctx, 3);
      const before = await ctx.prisma.coupon.findUniqueOrThrow({ where: { code: "BIENVENIDA10" } });
      const qty = Math.min(v.stock, Math.max(1, Math.ceil(100_000 / v.product.price)));
      const res = await order([{ variantId: v.id, quantity: qty }], { couponCode: "BIENVENIDA10" });
      expect(res.status).toBe(201);
      expect(res.body.order.discount).toBe(Math.round(res.body.order.subtotal * 0.1));
      expect((await ctx.prisma.coupon.findUniqueOrThrow({ where: { code: "BIENVENIDA10" } })).usedCount).toBe(before.usedCount + 1);
    });

    it("muestra el pedido en la cuenta del cliente", async () => {
      const u = await signup(ctx);
      const v = await variantWithStock(ctx);
      const r = await ctx.http().post("/orders").set(bearer(u.token)).send({
        items: [{ variantId: v.id, quantity: 1 }], customer: { ...CUSTOMER, email: u.email }, address: ADDRESS, shippingMethod: "PICKUP", paymentMethod: "COD", acceptTerms: true, saveAddress: true,
      });
      expect(r.status).toBe(201);
      const mine = await ctx.http().get("/me/orders").set(bearer(u.token));
      expect(mine.body.map((o: { number: string }) => o.number)).toContain(r.body.order.number);
      const other = await signup(ctx);
      expect((await ctx.http().get(`/me/orders/${r.body.order.number}`).set(bearer(other.token))).status).toBe(404);
    });
  });

  describe("administración", () => {
    it("exige rol de administrador", async () => {
      const u = await signup(ctx);
      expect((await ctx.http().get("/admin/stats")).status).toBe(401);
      expect((await ctx.http().get("/admin/stats").set(bearer(u.token))).status).toBe(403);
      const a = await signup(ctx, { admin: true });
      const s = await ctx.http().get("/admin/stats").set(bearer(a.token));
      expect(s.status).toBe(200);
      expect(s.body.payments.map((p: { method: string }) => p.method)).toEqual(expect.arrayContaining(["WOMPI", "MERCADOPAGO", "PAYU", "COD"]));
    });

    it("crea, edita y elimina productos con variantes", async () => {
      const a = await signup(ctx, { admin: true });
      const [cat, brand] = await Promise.all([ctx.prisma.category.findFirstOrThrow(), ctx.prisma.brand.findFirstOrThrow()]);
      const body = {
        name: "Camiseta de prueba", description: "Algodón pima de prueba para tests.", gender: "UNISEX", categoryId: cat.id, brandId: brand.id,
        price: 89_900, status: "ACTIVE", images: [{ url: "https://images.unsplash.com/photo-1?w=800" }],
        variants: [{ size: "M", color: "Negro", colorHex: "#000000", stock: 4 }, { size: "L", color: "Negro", colorHex: "#000000", stock: 2 }],
      };
      const c = await ctx.http().post("/admin/products").set(bearer(a.token)).send(body);
      expect(c.status).toBe(201);
      expect(c.body.slug).toBe("camiseta-de-prueba");

      const detail = await ctx.http().get(`/admin/products/${c.body.id}`).set(bearer(a.token));
      const m = detail.body.variants.find((v: { size: string }) => v.size === "M");
      const u = await ctx.http().put(`/admin/products/${c.body.id}`).set(bearer(a.token)).send({ ...body, price: 79_900, compareAtPrice: 89_900, variants: [{ ...body.variants[0], stock: 9 }] });
      expect(u.status).toBe(200);
      expect(u.body.variants).toHaveLength(1);
      expect(u.body.variants[0].id).toBe(m.id); // conserva el id de la variante
      expect(u.body.variants[0].stock).toBe(9);

      const bad = await ctx.http().put(`/admin/products/${c.body.id}`).set(bearer(a.token)).send({ ...body, compareAtPrice: 1000 });
      expect(bad.status).toBe(400);

      // Un segundo producto con el mismo nombre recibe otro slug y otros SKU.
      const twin = await ctx.http().post("/admin/products").set(bearer(a.token)).send(body);
      expect(twin.status).toBe(201);
      expect(twin.body.slug).not.toBe(c.body.slug);

      expect((await ctx.http().delete(`/admin/products/${c.body.id}`).set(bearer(a.token))).body).toEqual({ deleted: true });
    });

    it("cambia el estado del pedido y devuelve el stock al cancelar", async () => {
      const a = await signup(ctx, { admin: true });
      const v = await variantWithStock(ctx, 3);
      const res = await order([{ variantId: v.id, quantity: 2 }]);
      const o = await ctx.prisma.order.findUniqueOrThrow({ where: { number: res.body.order.number } });

      const ship = await ctx.http().patch(`/admin/orders/${o.id}/status`).set(bearer(a.token)).send({ status: "DELIVERED" });
      expect(ship.status).toBe(400); // transición inválida

      const cancel = await ctx.http().patch(`/admin/orders/${o.id}/status`).set(bearer(a.token)).send({ status: "CANCELLED", message: "Cliente lo pidió" });
      expect(cancel.status).toBe(200);
      expect(cancel.body.status).toBe("CANCELLED");
      expect((await ctx.prisma.productVariant.findUniqueOrThrow({ where: { id: v.id } })).stock).toBe(v.stock);
    });

    it("gestiona cupones e inventario", async () => {
      const a = await signup(ctx, { admin: true });
      const c = await ctx.http().post("/admin/coupons").set(bearer(a.token)).send({ code: "prueba20", type: "PERCENT", value: 20 });
      expect(c.status).toBe(201);
      expect(c.body.code).toBe("PRUEBA20");
      expect((await ctx.http().post("/admin/coupons").set(bearer(a.token)).send({ code: "PRUEBA20", type: "PERCENT", value: 20 })).status).toBe(409);
      expect((await ctx.http().post("/admin/coupons").set(bearer(a.token)).send({ code: "MUCHO", type: "PERCENT", value: 95 })).status).toBe(400);

      const v = await variantWithStock(ctx);
      const s = await ctx.http().patch(`/admin/inventory/${v.id}`).set(bearer(a.token)).send({ delta: -1 });
      expect(s.body.stock).toBe(v.stock - 1);
    });
  });
});
