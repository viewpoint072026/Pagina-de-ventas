import { loadConfig } from "./config";

describe("loadConfig", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = "test-secret-test-secret-test-secret-1234";
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("usa los valores de desarrollo por defecto", () => {
    delete process.env.PORT;
    delete process.env.WEB_ORIGIN;
    delete process.env.PUBLIC_WEB_URL;
    delete process.env.API_PUBLIC_URL;
    process.env.NODE_ENV = "development";
    const cfg = loadConfig();
    expect(cfg.port).toBe(4001);
    expect(cfg.webOrigins).toEqual(["http://localhost:3001"]);
    expect(cfg.webUrl).toBe("http://localhost:3001");
    expect(cfg.apiPublicUrl).toBe("http://localhost:4001");
  });

  it("acepta varios orígenes y quita la barra final de las URL", () => {
    process.env.WEB_ORIGIN = "https://casalena.co/, https://www.casalena.co";
    process.env.API_PUBLIC_URL = "https://api.casalena.co/";
    const cfg = loadConfig();
    expect(cfg.webOrigins).toEqual(["https://casalena.co/", "https://www.casalena.co"]);
    expect(cfg.webUrl).toBe("https://casalena.co");
    expect(cfg.apiPublicUrl).toBe("https://api.casalena.co");
  });

  it("se niega a arrancar en producción con orígenes locales", () => {
    process.env.NODE_ENV = "production";
    process.env.WEB_ORIGIN = "http://localhost:3001";
    expect(() => loadConfig()).toThrow(/WEB_ORIGIN/);
  });

  it("exige secreto JWT fuerte y SMTP en producción", () => {
    process.env.NODE_ENV = "production";
    process.env.WEB_ORIGIN = "https://casalena.co";
    process.env.JWT_ACCESS_SECRET = "change-me";
    expect(() => loadConfig()).toThrow(/JWT_ACCESS_SECRET/);
    process.env.JWT_ACCESS_SECRET = "x".repeat(40);
    process.env.MAIL_DRIVER = "console";
    expect(() => loadConfig()).toThrow(/MAIL_DRIVER/);
    process.env.MAIL_DRIVER = "smtp";
    delete process.env.SMTP_URL;
    expect(() => loadConfig()).toThrow(/SMTP_URL/);
    process.env.SMTP_URL = "smtp://u:p@mail.example:587";
    expect(loadConfig().mail.driver).toBe("smtp");
  });

  it("falta el secreto JWT", () => {
    delete process.env.JWT_ACCESS_SECRET;
    expect(() => loadConfig()).toThrow(/JWT_ACCESS_SECRET/);
  });

  it("rechaza un puerto inválido", () => {
    process.env.PORT = "abc";
    expect(() => loadConfig()).toThrow(/PORT/);
  });
});
