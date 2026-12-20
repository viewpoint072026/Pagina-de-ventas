import { Body, Controller, HttpCode, Module, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Transform } from "class-transformer";
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from "class-validator";
import { Public } from "../auth/decorators";
import { PHONE_RULE, trim, trimLower } from "../auth/dto";
import { PrismaService } from "../prisma/prisma.service";

class NewsletterDto {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;
}

class ContactDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  name: string;

  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" })
  email: string;

  @IsOptional() @Transform(trim) @Matches(PHONE_RULE, { message: "Teléfono inválido" })
  phone?: string;

  @Transform(trim) @IsString() @Length(3, 120, { message: "Escribe el asunto" })
  subject: string;

  @Transform(trim) @IsString() @Length(10, 3000, { message: "El mensaje debe tener entre 10 y 3000 caracteres" })
  message: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(40)
  orderNumber?: string;
}

@Controller()
export class SiteController {
  constructor(private readonly prisma: PrismaService) {}

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200) @Post("newsletter")
  async subscribe(@Body() dto: NewsletterDto) {
    await this.prisma.newsletterSubscriber.upsert({ where: { email: dto.email }, create: { email: dto.email }, update: {} });
    return { ok: true };
  }

  @Public() @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(201) @Post("contact")
  async contact(@Body() dto: ContactDto) {
    await this.prisma.contactMessage.create({ data: dto });
    return { ok: true };
  }
}

@Module({ controllers: [SiteController] })
export class SiteModule {}
