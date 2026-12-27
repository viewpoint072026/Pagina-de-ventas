import { Transform, Type } from "class-transformer";
import { IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateIf } from "class-validator";
import { PHONE_RULE, trim, trimLower } from "../auth/dto";
import { YMD } from "../restaurant/time";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
/** Quita espacios, guiones y paréntesis antes de validar el celular. */
const phone = ({ value }: { value: unknown }) => (typeof value === "string" ? value.replace(/[\s\-()]/g, "") : value);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const url = { protocols: ["https", "http"], require_protocol: true };

export const LANGS = ["es", "en"] as const;
export const ONLINE_METHODS = ["WOMPI", "MERCADOPAGO", "PAYU"] as const;
export const EVENT_METHODS = [...ONLINE_METHODS, "COD"] as const;

export class LangQueryDto {
  @IsOptional() @IsIn(LANGS)
  lang?: "es" | "en";
}

export class TokenQueryDto {
  @IsString() @Length(20, 100)
  token: string;

  /** Id de la transacción que la pasarela añade a la URL de retorno (Wompi: id; Mercado Pago: payment_id). */
  @IsOptional() @IsString() @MaxLength(64)
  tx?: string;

  @IsOptional() @IsIn(LANGS)
  lang?: "es" | "en";
}

export class RegisterDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  name: string;

  @Transform(trimLower) @IsEmail({}, { message: "Correo inválido" })
  email: string;

  @Transform(phone) @Matches(PHONE_RULE, { message: "Escribe un celular colombiano de 10 dígitos" })
  phone: string;

  @Type(() => Number) @IsInt() @Min(1, { message: "Elige al menos un cupo" }) @Max(10, { message: "Máximo 10 cupos por inscripción" })
  seats: number;

  /** Obligatorio si el evento tiene valor. */
  @IsOptional() @IsIn(EVENT_METHODS, { message: "Medio de pago inválido" })
  method?: (typeof EVENT_METHODS)[number];

  @IsOptional() @IsIn(LANGS)
  locale?: "es" | "en";

  @IsBoolean() @IsIn([true], { message: "Debes aceptar el tratamiento de datos" })
  acceptTerms: boolean;
}

export const PRIVATE_EVENT_TYPES = ["Cumpleaños", "Evento empresarial", "Aniversario", "Matrimonio o compromiso", "Grado", "Cena privada", "Otro"] as const;

export class PrivateEventDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  name: string;

  @Transform(trimLower) @IsEmail({}, { message: "Correo inválido" })
  email: string;

  @Transform(phone) @Matches(PHONE_RULE, { message: "Escribe un celular colombiano de 10 dígitos" })
  phone: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  company?: string | null;

  @IsIn(PRIVATE_EVENT_TYPES, { message: "Elige el tipo de evento" })
  eventType: (typeof PRIVATE_EVENT_TYPES)[number];

  @Matches(YMD, { message: "Fecha inválida" })
  date: string;

  @Type(() => Number) @IsInt() @Min(8, { message: "Los eventos privados son desde 8 invitados" }) @Max(300, { message: "Para más de 300 invitados escríbenos directamente" })
  guests: number;

  /** Presupuesto aproximado en COP. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000_000)
  budget?: number | null;

  /** Sede por su enlace (el sitio no conoce los ids). */
  @Transform(emptyToNull) @IsOptional() @Matches(SLUG, { message: "Sede inválida" }) @MaxLength(80)
  locationSlug?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(1500)
  message?: string | null;

  @IsOptional() @IsIn(LANGS)
  locale?: "es" | "en";

  @IsBoolean() @IsIn([true], { message: "Debes aceptar el tratamiento de datos" })
  acceptTerms: boolean;
}

// ------------------------------------------------------------------ panel

export class EventDto {
  @Transform(trim) @IsString() @Length(3, 120, { message: "El título debe tener entre 3 y 120 caracteres" })
  title: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120)
  titleEn?: string | null;

  @Transform(trim) @Matches(SLUG, { message: "El enlace solo puede tener minúsculas, números y guiones" }) @Length(3, 80)
  slug: string;

  @Transform(trim) @IsString() @Length(10, 220, { message: "El resumen debe tener entre 10 y 220 caracteres" })
  summary: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(220)
  summaryEn?: string | null;

  @Transform(trim) @IsString() @Length(10, 5000, { message: "Escribe la descripción del evento" })
  description: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(5000)
  descriptionEn?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de la imagen inválida" }) @MaxLength(500)
  image?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUUID("4")
  locationId?: string | null;

  @IsDateString({}, { message: "Fecha de inicio inválida" })
  startsAt: string;

  @IsDateString({}, { message: "Fecha de fin inválida" })
  endsAt: string;

  @Type(() => Number) @IsInt() @Min(0, { message: "El valor no puede ser negativo" }) @Max(20_000_000)
  price: number;

  @IsOptional() @ValidateIf((_, v) => v !== null) @Type(() => Number) @IsInt() @Min(1, { message: "Los cupos deben ser al menos 1" }) @Max(5000)
  capacity?: number | null;

  @IsIn(["DRAFT", "PUBLISHED", "CANCELLED"])
  status: "DRAFT" | "PUBLISHED" | "CANCELLED";
}

export class EventListDto {
  @IsOptional() @IsIn(["upcoming", "past", "all"])
  when?: "upcoming" | "past" | "all";
}

export class RegistrationUpdateDto {
  @IsIn(["CONFIRMED", "CANCELLED", "PAID"], { message: "Acción inválida" })
  action: "CONFIRMED" | "CANCELLED" | "PAID";
}

export class PrivateEventUpdateDto {
  @IsOptional() @IsIn(["NEW", "CONTACTED", "CONFIRMED", "DECLINED"])
  status?: "NEW" | "CONTACTED" | "CONFIRMED" | "DECLINED";

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(2000)
  notes?: string | null;
}

export class PrivateEventListDto {
  @IsOptional() @IsIn(["NEW", "CONTACTED", "CONFIRMED", "DECLINED"])
  status?: "NEW" | "CONTACTED" | "CONFIRMED" | "DECLINED";
}
