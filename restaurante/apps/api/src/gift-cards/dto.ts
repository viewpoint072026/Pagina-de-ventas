import { Transform, Type } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from "class-validator";
import { trim, trimLower } from "../auth/dto";
import { YMD } from "../restaurant/time";
import { LANGS, ONLINE_METHODS } from "../events/dto";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);

/** Montos sugeridos y límites de una tarjeta de regalo (COP). */
export const GIFT_AMOUNTS = [50_000, 100_000, 150_000, 200_000, 300_000];
export const GIFT_MIN = 30_000;
export const GIFT_MAX = 2_000_000;

export class GiftCardPurchaseDto {
  @Type(() => Number) @IsInt({ message: "Monto inválido" }) @Min(GIFT_MIN, { message: "El monto mínimo es $ 30.000" }) @Max(GIFT_MAX, { message: "El monto máximo es $ 2.000.000" })
  amount: number;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  purchaserName: string;

  @Transform(trimLower) @IsEmail({}, { message: "Tu correo es inválido" })
  purchaserEmail: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre de quien recibe el regalo" })
  recipientName: string;

  /** Si falta, la tarjeta le llega a quien la compra para que la entregue. */
  @Transform(emptyToNull) @IsOptional() @IsEmail({}, { message: "El correo de quien recibe es inválido" })
  recipientEmail?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(300, { message: "El mensaje puede tener hasta 300 caracteres" })
  message?: string | null;

  /** Día de envío al destinatario (hora de Bogotá). Vacío = apenas se apruebe el pago. */
  @Transform(emptyToNull) @IsOptional() @Matches(YMD, { message: "Fecha de envío inválida" })
  sendDate?: string | null;

  @IsIn(ONLINE_METHODS, { message: "Elige cómo quieres pagar" })
  method: (typeof ONLINE_METHODS)[number];

  @IsOptional() @IsIn(LANGS)
  locale?: "es" | "en";

  @IsBoolean() @IsIn([true], { message: "Debes aceptar los términos de la tarjeta de regalo" })
  acceptTerms: boolean;
}

export class BalanceQueryDto {
  @Transform(({ value }) => (typeof value === "string" ? value.toUpperCase().replace(/[^A-Z0-9]/g, "") : value))
  @IsString() @Length(8, 20, { message: "Escribe el código completo de la tarjeta" })
  code: string;
}

export class PurchaseQueryDto {
  @IsString() @Length(20, 100)
  token: string;

  @IsOptional() @IsString() @MaxLength(64)
  tx?: string;
}

// ------------------------------------------------------------------ panel

export class GiftCardIssueDto {
  @Type(() => Number) @IsInt() @Min(1_000, { message: "Monto inválido" }) @Max(GIFT_MAX * 5)
  amount: number;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre de quien compra" })
  purchaserName: string;

  @Transform(trimLower) @IsEmail({}, { message: "Correo de quien compra inválido" })
  purchaserEmail: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre de quien recibe" })
  recipientName: string;

  @Transform(emptyToNull) @IsOptional() @IsEmail({}, { message: "Correo de quien recibe inválido" })
  recipientEmail?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(300)
  message?: string | null;

  /** Enviar la tarjeta por correo al crearla. */
  @IsBoolean()
  sendEmail: boolean;
}

export class GiftCardRedeemDto {
  @Type(() => Number) @IsInt({ message: "Monto inválido" }) @Min(1, { message: "El monto debe ser mayor a cero" }) @Max(GIFT_MAX * 5)
  amount: number;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(200)
  note?: string | null;
}

export class GiftCardListDto {
  @IsOptional() @IsIn(["PENDING_PAYMENT", "ACTIVE", "REDEEMED", "CANCELLED"])
  status?: "PENDING_PAYMENT" | "ACTIVE" | "REDEEMED" | "CANCELLED";

  @Transform(trim) @IsOptional() @IsString() @MaxLength(80)
  q?: string;
}
