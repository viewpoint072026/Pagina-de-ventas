import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, Equals, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID, Length, Matches, Max, MaxLength, Min,
} from "class-validator";
import { PHONE_RULE, trim, trimLower } from "../auth/dto";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
const url = { protocols: ["https", "http"], require_protocol: true };
/** Las fotos subidas por el panel se sirven desde /media de la API; en local no tienen TLD. */
const urlOrLocal = { ...url, require_tld: false };

export const LANGS = ["es", "en"] as const;
export const GALLERY_CATEGORIES = ["COMIDA", "LUGAR", "EVENTOS"] as const;
export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

/**
 * Campo trampa contra bots: un input oculto que una persona nunca llena.
 * Si llega con texto, el servicio responde como si todo saliera bien y no guarda nada.
 */
class Honeypot {
  @IsOptional() @IsString() @MaxLength(200)
  website?: string;
}

export class LangQueryDto {
  @IsOptional() @IsIn(LANGS)
  lang?: (typeof LANGS)[number];
}

export class ReviewListQueryDto extends LangQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5)
  rating?: number;
}

export class ReviewCreateDto extends Honeypot {
  @Transform(trim) @IsString() @Length(2, 60, { message: "Escribe tu nombre (entre 2 y 60 caracteres)" })
  authorName: string;

  @Type(() => Number) @IsInt({ message: "Elige una calificación" }) @Min(1, { message: "Elige una calificación de 1 a 5" }) @Max(5, { message: "Elige una calificación de 1 a 5" })
  rating: number;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80, { message: "El título admite máximo 80 caracteres" })
  title?: string | null;

  @Transform(trim) @IsString() @Length(10, 1200, { message: "Cuéntanos un poco más (entre 10 y 1.200 caracteres)" })
  body: string;

  @IsOptional() @IsIn(LANGS)
  locale?: (typeof LANGS)[number];

  @IsBoolean() @Equals(true, { message: "Debes aceptar la política de tratamiento de datos" })
  acceptPrivacy: boolean;
}

export class ContactDto extends Honeypot {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  name: string;

  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;

  @Transform(emptyToNull) @IsOptional() @Matches(PHONE_RULE, { message: "Teléfono inválido" })
  phone?: string | null;

  @IsIn(["general", "reservas", "pedidos", "eventos", "trabajo", "proveedores", "prensa"], { message: "Elige un asunto" })
  subject: string;

  @Transform(trim) @IsString() @Length(10, 2000, { message: "El mensaje debe tener entre 10 y 2.000 caracteres" })
  message: string;

  @IsOptional() @IsIn(LANGS)
  locale?: (typeof LANGS)[number];

  @IsBoolean() @Equals(true, { message: "Debes aceptar la política de tratamiento de datos" })
  acceptPrivacy: boolean;
}

export class NewsletterDto extends Honeypot {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;

  @IsOptional() @IsIn(LANGS)
  locale?: (typeof LANGS)[number];

  @IsBoolean() @Equals(true, { message: "Debes aceptar la política de tratamiento de datos" })
  acceptPrivacy: boolean;
}

// ------------------------------------------------------------------ panel

export class AdminReviewQueryDto {
  @IsOptional() @IsIn(REVIEW_STATUSES)
  status?: (typeof REVIEW_STATUSES)[number];
}

export class AdminReviewUpdateDto {
  @IsOptional() @IsIn(REVIEW_STATUSES)
  status?: (typeof REVIEW_STATUSES)[number];

  @IsOptional() @IsBoolean()
  featured?: boolean;

  /** Respuesta pública del restaurante (vacía = sin respuesta). */
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(800)
  reply?: string | null;
}

export class GalleryDto {
  @Transform(trim) @IsUrl(urlOrLocal, { message: "URL de la foto inválida" }) @MaxLength(500)
  url: string;

  @Transform(trim) @IsString() @Length(3, 140, { message: "Describe la foto (texto alternativo de 3 a 140 caracteres)" })
  alt: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(140)
  altEn?: string | null;

  @IsIn(GALLERY_CATEGORIES, { message: "Categoría inválida" })
  category: (typeof GALLERY_CATEGORIES)[number];

  @IsOptional() @IsBoolean()
  active?: boolean;
}

export class ReorderDto {
  @IsArray() @ArrayMaxSize(500) @IsUUID("4", { each: true })
  ids: string[];
}

export class TeamDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre" })
  name: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el cargo" })
  role: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  roleEn?: string | null;

  @Transform(trim) @IsString() @Length(10, 800, { message: "La biografía debe tener entre 10 y 800 caracteres" })
  bio: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(800)
  bioEn?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUrl(urlOrLocal, { message: "URL de la foto inválida" }) @MaxLength(500)
  photo?: string | null;

  @IsOptional() @IsBoolean()
  active?: boolean;
}

export class MessageQueryDto {
  @IsOptional() @IsIn(["pending", "handled", "all"])
  filter?: "pending" | "handled" | "all";
}

export class MessageUpdateDto {
  @IsBoolean()
  handled: boolean;
}
