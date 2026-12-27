import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, IsBoolean, IsEmail, IsIn, IsInt, IsLatitude, IsLongitude, IsOptional, IsString, IsUrl, Length, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from "class-validator";
import { trim, trimLower } from "../auth/dto";
import { HHMM, YMD } from "../restaurant/time";

/** Cadena vacía → null, para poder borrar campos opcionales desde el panel. */
const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
const url = { protocols: ["https", "http"], require_protocol: true };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WHATSAPP = /^57\d{10}$/;

export const RESTAURANT_TYPES = ["CASUAL", "GOURMET", "RAPIDA", "CAFE"] as const;

export class SettingsDto {
  @Transform(trim) @IsString() @Length(2, 60, { message: "El nombre debe tener entre 2 y 60 caracteres" })
  name: string;

  @Transform(trim) @IsString() @Length(2, 120)
  tagline: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120)
  taglineEn?: string | null;

  @Transform(trim) @IsString() @MaxLength(600)
  description: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(600)
  descriptionEn?: string | null;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120, { message: "Tipos de cocina: máximo 120 caracteres" })
  cuisine?: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120)
  cuisineEn?: string | null;

  @IsIn(RESTAURANT_TYPES, { message: "Tipo de restaurante inválido" })
  type: (typeof RESTAURANT_TYPES)[number];

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL del logo inválida" }) @MaxLength(500)
  logoUrl?: string | null;

  @Transform(trimLower) @IsEmail({}, { message: "Correo de contacto inválido" })
  email: string;

  @Transform(trim) @IsString() @Length(7, 30, { message: "Teléfono inválido" })
  phone: string;

  @Transform(({ value }) => (typeof value === "string" ? value.replace(/\D/g, "") : value))
  @Matches(WHATSAPP, { message: "WhatsApp: escribe 57 seguido del celular de 10 dígitos (p. ej. 573001234567)" })
  whatsapp: string;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de Instagram inválida" })
  instagram?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de Facebook inválida" })
  facebook?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de TikTok inválida" })
  tiktok?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de reseñas de Google inválida" })
  googleReviewsUrl?: string | null;

  @Transform(trim) @IsString() @MaxLength(120)
  legalName: string;

  @Transform(trim) @IsString() @MaxLength(30)
  nit: string;

  @IsBoolean() reservationsEnabled: boolean;
  @IsBoolean() deliveryEnabled: boolean;
  @IsBoolean() pickupEnabled: boolean;
  @IsBoolean() eventsEnabled: boolean;
  @IsBoolean() giftCardsEnabled: boolean;

  @Type(() => Number) @IsInt() @Min(0) @Max(30)
  suggestedTipPercent: number;
}

export class LocationDto {
  @Transform(trim) @IsString() @Length(2, 80)
  name: string;

  @Transform(trimLower) @Matches(SLUG, { message: "El identificador solo admite minúsculas, números y guiones" }) @Length(2, 60)
  slug: string;

  @Transform(trim) @IsString() @Length(4, 160, { message: "Escribe la dirección" })
  address: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  neighborhood?: string | null;

  @Transform(trim) @IsString() @Length(2, 80)
  city: string;

  @Transform(trim) @IsString() @Length(2, 80)
  department: string;

  @Transform(emptyToNull) @IsOptional() @Type(() => Number) @IsLatitude({ message: "Latitud inválida" })
  latitude?: number | null;

  @Transform(emptyToNull) @IsOptional() @Type(() => Number) @IsLongitude({ message: "Longitud inválida" })
  longitude?: number | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @Length(7, 30)
  phone?: string | null;

  @Transform(({ value }) => (typeof value === "string" ? value.replace(/\D/g, "") || null : value))
  @IsOptional() @Matches(WHATSAPP, { message: "WhatsApp de la sede: 57 seguido del celular de 10 dígitos" })
  whatsapp?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsEmail({}, { message: "Correo de la sede inválido" })
  email?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(400)
  directions?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(400)
  directionsEn?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(200)
  parking?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(200)
  parkingEn?: string | null;

  @IsBoolean() isMain: boolean;
  @IsBoolean() active: boolean;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(999)
  sortOrder?: number;
}

export class ShiftDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(6)
  dayOfWeek: number;

  @Matches(HHMM, { message: "Hora de apertura inválida (HH:MM)" })
  open: string;

  @Matches(HHMM, { message: "Hora de cierre inválida (HH:MM)" })
  close: string;
}

export class HoursDto {
  @ValidateNested({ each: true }) @Type(() => ShiftDto) @ArrayMaxSize(28)
  shifts: ShiftDto[];
}

export class SpecialDayDto {
  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @IsBoolean()
  closed: boolean;

  @ValidateIf((o: SpecialDayDto) => !o.closed) @Matches(HHMM, { message: "Hora de apertura inválida (HH:MM)" })
  open?: string;

  @ValidateIf((o: SpecialDayDto) => !o.closed) @Matches(HHMM, { message: "Hora de cierre inválida (HH:MM)" })
  close?: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  note?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  noteEn?: string | null;
}

export class UserListDto {
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80)
  q?: string;

  @IsOptional() @IsIn(["CUSTOMER", "ADMIN"])
  role?: "CUSTOMER" | "ADMIN";

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;
}

export class UserUpdateDto {
  @IsOptional() @IsIn(["CUSTOMER", "ADMIN"])
  role?: "CUSTOMER" | "ADMIN";

  @IsOptional() @IsIn(["ACTIVE", "SUSPENDED"])
  status?: "ACTIVE" | "SUSPENDED";
}

export class UploadQueryDto {
  @IsOptional() @IsIn(["logo", "platos", "galeria", "eventos", "equipo", "general"])
  kind?: "logo" | "platos" | "galeria" | "eventos" | "equipo" | "general";
}

export class SiteQueryDto {
  @IsOptional() @IsIn(["es", "en"])
  lang?: "es" | "en";
}
