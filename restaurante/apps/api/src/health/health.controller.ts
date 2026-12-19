import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../auth/decorators";
import { PrismaService } from "../prisma/prisma.service";

/** Usado por el HEALTHCHECK de Docker y los balanceadores: responde 200 solo si la base de datos contesta. */
@Controller("health")
@Public()
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({ ok: false, db: "down" });
    }
    return { ok: true, db: "up" };
  }
}
