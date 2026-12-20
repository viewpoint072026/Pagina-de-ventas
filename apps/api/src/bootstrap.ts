import { INestApplication, ValidationPipe } from "@nestjs/common";
import cookieParser from "cookie-parser";
import express, { json, urlencoded } from "express";
import helmet from "helmet";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { CONFIG, type AppConfig } from "./config";

/** Configuración compartida por main.ts y las pruebas e2e. */
export function configureApp(app: INestApplication) {
  const cfg = app.get<AppConfig>(CONFIG);
  const ex = app as NestExpressApplication;
  ex.set("trust proxy", 1);
  ex.disable("x-powered-by");
  // Las fotos subidas se muestran desde el dominio de la tienda.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cookieParser());
  app.use(json({ limit: "1mb" }));
  // PayU notifica la página de confirmación con un formulario URL-encoded.
  app.use(urlencoded({ limit: "100kb", extended: false }));
  app.enableCors({ origin: cfg.webOrigins, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.use("/media", express.static(cfg.storage.dir, { maxAge: "30d", immutable: true, index: false, dotfiles: "deny" }));
  app.enableShutdownHooks();
  return cfg;
}
