import { boot, bearer, lastMail, signup, type Ctx } from "./helpers";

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
    expect((await lastMail(ctx, (m) => m.to === "ana@example.com" && m.template === "welcome")).subject).toBe("Bienvenido a Casa Leña");
  });

  it("inicia sesión, rota el refresh token y cierra sesión", async () => {
    await signup(ctx, { email: "rota@example.com" });
    const login = await ctx.http().post("/auth/login").send({ email: "rota@example.com", password: "ClaveSegura123" });
    expect(login.status).toBe(200);
    const cookie = login.get("Set-Cookie")!.find((c) => c.startsWith("casalena_rt="))!;
    expect(cookie).toMatch(/HttpOnly/i);

    const c0 = cookie.split(";")[0];
    const rt = (r: import("supertest").Response) => r.get("Set-Cookie")!.find((c) => c.startsWith("casalena_rt="))!.split(";")[0];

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
    const c = login.get("Set-Cookie")!.find((x) => x.startsWith("casalena_rt="))!.split(";")[0];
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
    const mail = await lastMail(ctx, (m) => m.to === "olvido@example.com" && m.template === "passwordReset");
    const token = decodeURIComponent(/token=([^"&\s]+)/.exec(mail.text)![1]);
    const stored = await ctx.prisma.passwordResetToken.findFirst({ where: { user: { email: "olvido@example.com" } } });
    expect(stored?.tokenHash).not.toBe(token);

    expect((await ctx.http().post("/auth/reset-password").send({ token, password: "NuevaClave456" })).status).toBe(204);
    expect((await ctx.http().post("/auth/reset-password").send({ token, password: "OtraClave789" })).status).toBe(400);
    expect((await ctx.http().post("/auth/login").send({ email: "olvido@example.com", password: "NuevaClave456" })).status).toBe(200);
  });

  it("envía los correos en el idioma del cliente y dirige al administrador al panel", async () => {
    await signup(ctx, { email: "english@example.com", locale: "en" });
    const welcome = await lastMail(ctx, (m) => m.to === "english@example.com" && m.template === "welcome");
    expect(welcome.subject).toBe("Welcome to Casa Leña");

    await ctx.http().post("/auth/forgot-password").send({ email: "english@example.com" });
    const reset = await lastMail(ctx, (m) => m.to === "english@example.com" && m.template === "passwordReset");
    expect(reset.subject).toBe("Reset your password");
    expect(reset.text).toContain("/en/reset-password?token=");

    await signup(ctx, { email: "jefe@example.com", admin: true });
    await ctx.http().post("/auth/forgot-password").send({ email: "jefe@example.com" });
    const adminReset = await lastMail(ctx, (m) => m.to === "jefe@example.com" && m.template === "passwordReset");
    expect(adminReset.text).toContain("/admin/restablecer?token=");
  });

  it("usa el nombre configurado en el panel en los correos", async () => {
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { name: "Fogón Alma" } });
    await signup(ctx, { email: "nombre@example.com" });
    const m = await lastMail(ctx, (x) => x.to === "nombre@example.com");
    expect(m.subject).toBe("Bienvenido a Fogón Alma");
    await ctx.prisma.restaurantSettings.update({ where: { id: 1 }, data: { name: "Casa Leña" } });
  });
});
