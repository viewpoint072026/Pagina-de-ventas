import "reflect-metadata";
import { existsSync } from "fs";
if (existsSync(".env")) process.loadEnvFile(".env");
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { configureApp } from "./bootstrap";

async function main() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const cfg = configureApp(app);
  await (cfg.host ? app.listen(cfg.port, cfg.host) : app.listen(cfg.port));
  console.log(`API de ${cfg.restaurantName} escuchando en http://localhost:${cfg.port}`);
}
main();
