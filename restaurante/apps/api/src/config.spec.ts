import { loadConfig } from "./config";

describe("loadConfig", () => {
  const saved = { ...process.env };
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

  it("rechaza un puerto inválido", () => {
    process.env.PORT = "abc";
    expect(() => loadConfig()).toThrow(/PORT/);
  });
});
