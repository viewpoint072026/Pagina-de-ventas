import { boot, bearer, signup, type Ctx } from "./helpers";

describe("Cuentas (e2e)", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
  });
  afterAll(async () => ctx.app.close());

  it("registra, rechaza duplicados y contraseñas débiles", async () => {
    const u = await signup(ctx, { email: "ana@example.com" });
    expect(u.token).toBeTruthy();
    const me = await ctx.http().get("/auth/me").set(bearer(u.token));
    expect(me.status).toBe(200);
    expect(me.body.email).toBe("ana@example.com");
    expect(me.body.passwordHash).toBeUndefined();

    const dup = await ctx.http().post("/auth/register").send({ email: "ANA@example.com", password: "ClaveSegura123", firstName: "A", lastName: "B", acceptTerms: true });
    expect(dup.status).toBe(409);
    const weak = await ctx.http().post("/auth/register").send({ email: "b@example.com", password: "corta", firstName: "A", lastName: "B", acceptTerms: true });
    expect(weak.status).toBe(400);
    const terms = await ctx.http().post("/auth/register").send({ email: "c@example.com", password: "ClaveSegura123", firstName: "A", lastName: "B", acceptTerms: false });
    expect(terms.status).toBe(400);
    expect(ctx.mail.outbox.some((m) => m.to === "ana@example.com" && m.template === "welcome")).toBe(true);
  });

  it("inicia sesión, rota el refresh token y cierra sesión", async () => {
    await signup(ctx, { email: "rota@example.com" });
    const login = await ctx.http().post("/auth/login").send({ email: "rota@example.com", password: "ClaveSegura123" });
    expect(login.status).toBe(200);
    const cookie = login.get("Set-Cookie")!.find((c) => c.startsWith("tienda_rt="))!;
    expect(cookie).toMatch(/HttpOnly/i);

    const c0 = cookie.split(";")[0];
    const rt = (r: import("supertest").Response) => r.get("Set-Cookie")!.find((c) => c.startsWith("tienda_rt="))!.split(";")[0];

    const r1 = await ctx.http().post("/auth/refresh").set("Cookie", c0);
    expect(r1.status).toBe(200);
    // Dos pestañas que renuevan casi a la vez: el token recién rotado se acepta unos segundos.
    const r2 = await ctx.http().post("/auth/refresh").set("Cookie", c0);
    expect(r2.status).toBe(200);

    // Pasada la gracia, reutilizar el token viejo revoca la sesión completa.
    const sessionId = c0.split("=")[1].split(".")[0];
    await ctx.prisma.session.update({ where: { id: sessionId }, data: { rotatedAt: new Date(Date.now() - 120_000) } });
    expect((await ctx.http().post("/auth/refresh").set("Cookie", c0)).status).toBe(401);
    expect((await ctx.http().post("/auth/refresh").set("Cookie", rt(r2))).status).toBe(401);
  });

  it("cierra sesión e invalida el refresh token", async () => {
    await signup(ctx, { email: "salir@example.com" });
    const login = await ctx.http().post("/auth/login").send({ email: "salir@example.com", password: "ClaveSegura123" });
    const c = login.get("Set-Cookie")!.find((x) => x.startsWith("tienda_rt="))!.split(";")[0];
    expect((await ctx.http().post("/auth/logout").set("Cookie", c)).status).toBe(204);
    expect((await ctx.http().post("/auth/refresh").set("Cookie", c)).status).toBe(401);
  });

  it("bloquea la cuenta tras 5 intentos fallidos", async () => {
    await signup(ctx, { email: "lock@example.com" });
    for (let i = 0; i < 5; i++) {
      expect((await ctx.http().post("/auth/login").send({ email: "lock@example.com", password: "Incorrecta123" })).status).toBe(401);
    }
    const blocked = await ctx.http().post("/auth/login").send({ email: "lock@example.com", password: "ClaveSegura123" });
    expect(blocked.status).toBe(403);
  });

  it("recupera la contraseña con un enlace de un solo uso", async () => {
    await signup(ctx, { email: "olvido@example.com" });
    // No revela si el correo existe.
    expect((await ctx.http().post("/auth/forgot-password").send({ email: "nadie@example.com" })).status).toBe(202);
    expect((await ctx.http().post("/auth/forgot-password").send({ email: "olvido@example.com" })).status).toBe(202);
    const mail = [...ctx.mail.outbox].reverse().find((m) => m.to === "olvido@example.com" && m.template === "passwordReset")!;
    const token = decodeURIComponent(/token=([^"&\s]+)/.exec(mail.text)![1]);
    const stored = await ctx.prisma.passwordResetToken.findFirst({ where: { user: { email: "olvido@example.com" } } });
    expect(stored?.tokenHash).not.toBe(token);

    expect((await ctx.http().post("/auth/reset-password").send({ token, password: "NuevaClave456" })).status).toBe(204);
    expect((await ctx.http().post("/auth/reset-password").send({ token, password: "OtraClave789" })).status).toBe(400);
    expect((await ctx.http().post("/auth/login").send({ email: "olvido@example.com", password: "NuevaClave456" })).status).toBe(200);
  });

  it("gestiona direcciones y favoritos de la cuenta", async () => {
    const u = await signup(ctx);
    const addr = await ctx.http().post("/me/addresses").set(bearer(u.token)).send({
      label: "Casa", fullName: "Ana Pérez", phone: "3001234567", line1: "Carrera 7 #45-10", city: "Bogotá", department: "Bogotá D.C.", isDefault: true,
    });
    expect(addr.status).toBe(201);
    expect((await ctx.http().get("/me/addresses").set(bearer(u.token))).body).toHaveLength(1);

    const p = await ctx.prisma.product.findFirstOrThrow({ where: { status: "ACTIVE" } });
    expect((await ctx.http().post("/me/favorites").set(bearer(u.token)).send({ productId: p.id })).status).toBe(200);
    expect((await ctx.http().get("/me/favorites/ids").set(bearer(u.token))).body).toContain(p.id);
    expect((await ctx.http().get("/me/favorites")).status).toBe(401);
  });
});
