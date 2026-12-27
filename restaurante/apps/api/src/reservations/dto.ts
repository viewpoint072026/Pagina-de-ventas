import { Transform, Type } from "class-transformer";
import { Equals, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateIf } from "class-validator";
import { PHONE_RULE, trim, trimLower } from "../auth/dto";
import { HHMM, YMD } from "../restaurant/time";
import { MAX_PARTY_ONLINE } from "./availability";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Código de reserva: CL- y seis caracteres. */
const CODE = /^CL-[A-Z0-9]{6}$|^R\d{8}$/;
const upper = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() : value);

export const OCCASIONS = ["birthday", "anniversary", "business", "date", "celebration", "other"] as const;
export const RESERVATION_STATUSES = ["PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;
export const WAITLIST_STATUSES = ["WAITING", "NOTIFIED", "SEATED", "CANCELLED"] as const;

export class LangDto {
  @IsOptional() @IsIn(["es", "en"])
  lang?: "es" | "en";
}

export class AvailabilityQueryDto extends LangDto {
  @Matches(SLUG, { message: "Sede inválida" })
  location: string;

  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PARTY_ONLINE, { message: `Para grupos de más de ${MAX_PARTY_ONLINE} personas escríbenos por WhatsApp` })
  party: number;
}

class SlotDto {
  @Matches(SLUG, { message: "Sede inválida" })
  location: string;

  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @Matches(HHMM, { message: "Hora inválida (HH:MM)" })
  time: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PARTY_ONLINE, { message: `Para grupos de más de ${MAX_PARTY_ONLINE} personas escríbenos por WhatsApp` })
  partySize: number;

  /** Zona preferida (salon, terraza, barra). Sin zona, se asigna la primera con cupo. */
  @Transform(emptyToNull) @IsOptional() @Matches(SLUG, { message: "Zona inválida" })
  area?: string | null;
}

class GuestDto extends SlotDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  name: string;

  @Transform(trim) @Matches(PHONE_RULE, { message: "Teléfono inválido: escribe un celular de 10 dígitos" })
  phone: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(500)
  notes?: string | null;

  @IsOptional() @IsIn(["es", "en"])
  locale?: "es" | "en";
}

export class CreateReservationDto extends GuestDto {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;

  @Transform(emptyToNull) @IsOptional() @IsIn(OCCASIONS)
  occasion?: (typeof OCCASIONS)[number] | null;

  @IsBoolean() @Equals(true, { message: "Debes aceptar la política de tratamiento de datos" })
  acceptPolicy: boolean;
}

export class WaitlistDto extends GuestDto {
  @Transform(emptyToNull) @IsOptional() @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email?: string | null;

  @IsBoolean() @Equals(true, { message: "Debes aceptar la política de tratamiento de datos" })
  acceptPolicy: boolean;
}

export class ManageDto extends LangDto {
  @Transform(upper) @Matches(CODE, { message: "Código de reserva inválido" })
  code: string;

  @IsString() @Length(20, 100)
  token: string;
}

/** Nueva hora de una reserva de la cuenta. */
export class MyChangeDto extends LangDto {
  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @Matches(HHMM, { message: "Hora inválida (HH:MM)" })
  time: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PARTY_ONLINE)
  partySize: number;

  @Transform(emptyToNull) @IsOptional() @Matches(SLUG, { message: "Zona inválida" })
  area?: string | null;
}

export class ChangeReservationDto extends MyChangeDto {
  @Transform(upper) @Matches(CODE, { message: "Código de reserva inválido" })
  code: string;

  @IsString() @Length(20, 100)
  token: string;
}

// ------------------------------------------------------------------ panel

export class AdminDayQueryDto {
  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @IsUUID("4", { message: "Sede inválida" })
  location: string;
}

export class AdminMonthQueryDto {
  @Matches(MONTH, { message: "Mes inválido (AAAA-MM)" })
  month: string;

  @IsUUID("4", { message: "Sede inválida" })
  location: string;
}

export class AdminSearchDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe al menos 2 caracteres" })
  q: string;
}

export class AdminReservationDto {
  @IsUUID("4", { message: "Sede inválida" })
  locationId: string;

  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @Matches(HHMM, { message: "Hora inválida (HH:MM)" })
  time: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(60)
  partySize: number;

  @Transform(emptyToNull) @IsOptional() @IsUUID("4", { message: "Zona inválida" })
  areaId?: string | null;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre" })
  name: string;

  @Transform(trim) @IsString() @Length(7, 30, { message: "Teléfono inválido" })
  phone: string;

  @Transform(emptyToNull) @IsOptional() @IsEmail({}, { message: "Correo inválido" })
  email?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsIn(OCCASIONS)
  occasion?: (typeof OCCASIONS)[number] | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(500)
  notes?: string | null;

  @IsOptional() @IsIn(["es", "en"])
  locale?: "es" | "en";

  @IsOptional() @IsIn(["PENDING", "CONFIRMED", "SEATED"])
  status?: "PENDING" | "CONFIRMED" | "SEATED";

  /** Reservar aunque la zona esté llena (el equipo decide). */
  @IsOptional() @IsBoolean()
  force?: boolean;
}

export class AdminReservationUpdateDto {
  @IsOptional() @IsIn(RESERVATION_STATUSES)
  status?: (typeof RESERVATION_STATUSES)[number];

  @IsOptional() @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date?: string;

  @ValidateIf((o: AdminReservationUpdateDto) => o.date !== undefined) @Matches(HHMM, { message: "Hora inválida (HH:MM)" })
  time?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(60)
  partySize?: number;

  @Transform(emptyToNull) @IsOptional() @IsUUID("4", { message: "Zona inválida" })
  areaId?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(500)
  notes?: string | null;

  @IsOptional() @IsBoolean()
  force?: boolean;

  /** Avisar al cliente por correo de la cancelación o el cambio. */
  @IsOptional() @IsBoolean()
  notify?: boolean;
}

export class AdminWaitlistDto {
  @IsUUID("4", { message: "Sede inválida" })
  locationId: string;

  @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date: string;

  @Matches(HHMM, { message: "Hora inválida (HH:MM)" })
  time: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(60)
  partySize: number;

  @Transform(emptyToNull) @IsOptional() @IsUUID("4")
  areaId?: string | null;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre" })
  name: string;

  @Transform(trim) @IsString() @Length(7, 30, { message: "Teléfono inválido" })
  phone: string;

  @Transform(emptyToNull) @IsOptional() @IsEmail({}, { message: "Correo inválido" })
  email?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(500)
  notes?: string | null;
}

export class AdminWaitlistUpdateDto {
  @IsIn(WAITLIST_STATUSES)
  status: (typeof WAITLIST_STATUSES)[number];
}

export class AreaDto {
  @Transform(trim) @IsString() @Length(2, 60, { message: "El nombre debe tener entre 2 y 60 caracteres" })
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(60)
  nameEn?: string | null;

  @Transform(trimLower) @Matches(SLUG, { message: "El identificador solo admite minúsculas, números y guiones" }) @Length(2, 40)
  slug: string;

  @Type(() => Number) @IsInt() @Min(1, { message: "La capacidad debe ser al menos 1" }) @Max(500)
  capacity: number;

  @Type(() => Number) @IsInt() @Min(1) @Max(60)
  maxPartySize: number;

  @IsBoolean()
  active: boolean;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(999)
  sortOrder?: number;
}
