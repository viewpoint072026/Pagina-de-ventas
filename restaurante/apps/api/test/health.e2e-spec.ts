import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/bootstrap";

describe("Salud de la API (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
  });
  afterAll(() => app.close());

  it("GET /health responde con la base de datos arriba", async () => {
    const res = await request(app.getHttpServer()).get("/health").expect(200);
    expect(res.body).toEqual({ ok: true, db: "up" });
  });

  it("aplica las cabeceras de seguridad y CORS solo para el sitio", async () => {
    const res = await request(app.getHttpServer()).get("/health").set("Origin", "http://localhost:3001").expect(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3001");
    const other = await request(app.getHttpServer()).get("/health").set("Origin", "https://otro.example").expect(200);
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("responde 404 en rutas desconocidas", async () => {
    await request(app.getHttpServer()).get("/no-existe").expect(404);
  });
});
