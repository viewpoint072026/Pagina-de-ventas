import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, ArrayMinSize, Equals, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from "class-validator";
import { PHONE_RULE, trim, trimLower } from "../auth/dto";
import { YMD } from "../restaurant/time";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
const upperOrNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() || null : value);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const ORDER_TYPES = ["DELIVERY", "PICKUP"] as const;
export const ORDER_METHODS = ["WOMPI", "MERCADOPAGO", "PAYU", "COD"] as const;
export const ORDER_STATUSES = ["PENDING_PAYMENT", "RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"] as const;

export class LangDto {
  @IsOptional() @IsIn(["es", "en"])
  lang?: "es" | "en";
}

export class SlotsQueryDto {
  @Matches(SLUG, { message: "Sede inválida" })
  location: string;

  @IsIn(ORDER_TYPES)
  type: (typeof ORDER_TYPES)[number];

  @IsOptional() @IsUUID()
  zoneId?: string;
}

export class OrderLineDto {
  @Matches(SLUG, { message: "Plato inválido" })
  dish: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(20, { message: "Máximo 20 unidades por plato. Para pedidos grandes escríbenos por WhatsApp." })
  quantity: number;

  @IsArray() @ArrayMaxSize(30) @IsUUID(undefined, { each: true })
  options: string[];

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(200, { message: "La nota del plato puede tener hasta 200 caracteres" })
  notes?: string | null;
}

/** Lo que se necesita para cotizar: el servidor calcula siempre los valores. */
export class QuoteDto {
  @Matches(SLUG, { message: "Sede inválida" })
  location: string;

  @IsIn(ORDER_TYPES, { message: "Elige domicilio o recoger" })
  type: (typeof ORDER_TYPES)[number];

  @ValidateNested({ each: true }) @Type(() => OrderLineDto) @ArrayMinSize(1, { message: "Tu pedido está vacío" }) @ArrayMaxSize(40)
  items: OrderLineDto[];

  @IsOptional() @IsUUID()
  zoneId?: string | null;

  /** Hora elegida (ISO). Vacío = lo antes posible. */
  @Transform(emptyToNull) @IsOptional() @IsISO8601()
  scheduledFor?: string | null;

  @Transform(upperOrNull) @IsOptional() @IsString() @MaxLength(40)
  coupon?: string | null;

  @Transform(upperOrNull) @IsOptional() @IsString() @MaxLength(40)
  giftCard?: string | null;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(30)
  tipPercent?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(500_000, { message: "La propina es demasiado alta" })
  tip?: number;

  @IsOptional() @IsIn(["es", "en"])
  locale?: "es" | "en";
}

export class CreateOrderDto extends QuoteDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe tu nombre" })
  name: string;

  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;

  @Transform(({ value }) => (typeof value === "string" ? value.replace(/[\s().-]/g, "") : value))
  @Matches(PHONE_RULE, { message: "Teléfono inválido: escribe un celular de 10 dígitos" })
  phone: string;

  @ValidateIf((o: CreateOrderDto) => o.type === "DELIVERY") @Transform(trim) @IsString() @Length(5, 160, { message: "Escribe la dirección de entrega" })
  line1?: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120)
  line2?: string | null;

  @ValidateIf((o: CreateOrderDto) => o.type === "DELIVERY") @Transform(trim) @IsString() @Length(2, 80, { message: "Elige tu barrio" })
  neighborhood?: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(400)
  notes?: string | null;

  /** Vacío solo si la tarjeta de regalo cubre todo. */
  @IsOptional() @IsIn(ORDER_METHODS, { message: "Elige cómo quieres pagar" })
  method?: (typeof ORDER_METHODS)[number] | null;

  /** Total que vio el cliente: si cambió algo en la carta, se le avisa antes de cobrar. */
  @Type(() => Number) @IsInt() @Min(0)
  expectedTotal: number;

  @IsUUID()
  idempotencyKey: string;

  @IsBoolean() @Equals(true, { message: "Debes aceptar la política de datos" })
  acceptTerms: boolean;
}

export class OrderAccessDto extends LangDto {
  @IsString() @Length(20, 100)
  token: string;

  @IsOptional() @IsString() @MaxLength(64)
  tx?: string;
}

export class PayOrderDto {
  @IsIn(ORDER_METHODS, { message: "Elige cómo quieres pagar" })
  method: (typeof ORDER_METHODS)[number];
}

// ------------------------------------------------------------------ panel

export class BoardQueryDto {
  @IsOptional() @IsUUID()
  location?: string;
}

export class OrderListDto extends BoardQueryDto {
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80)
  q?: string;

  @IsOptional() @IsIn(ORDER_STATUSES)
  status?: (typeof ORDER_STATUSES)[number];

  @IsOptional() @IsIn(ORDER_TYPES)
  type?: (typeof ORDER_TYPES)[number];

  @IsOptional() @Matches(YMD, { message: "Fecha inválida (AAAA-MM-DD)" })
  date?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;
}

export class OrderStatusDto {
  @IsIn(["RECEIVED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"], { message: "Estado inválido" })
  status: "RECEIVED" | "PREPARING" | "READY" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED" | "REFUNDED";

  /** Motivo de la cancelación (lo ve el cliente). */
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(200)
  reason?: string | null;
}

export class DeliveryZoneDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el nombre de la zona" })
  name: string;

  @Transform(({ value }) => (Array.isArray(value) ? [...new Set(value.map((v) => String(v).trim()).filter(Boolean))] : value))
  @IsArray() @ArrayMinSize(1, { message: "Agrega al menos un barrio" }) @ArrayMaxSize(80) @IsString({ each: true }) @MaxLength(80, { each: true })
  neighborhoods: string[];

  @Type(() => Number) @IsInt() @Min(0) @Max(200_000)
  fee: number;

  @Type(() => Number) @IsInt() @Min(0) @Max(2_000_000)
  minOrder: number;

  @Transform(({ value }) => (value === "" || value == null ? null : Number(value))) @IsOptional() @IsInt() @Min(0) @Max(5_000_000)
  freeFrom?: number | null;

  @Type(() => Number) @IsInt() @Min(10) @Max(240)
  etaMinutes: number;

  @IsBoolean()
  active: boolean;
}

export class CouponDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9-]{3,30}$/, { message: "El código admite letras sin tilde, números y guiones (3 a 30)" })
  code: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(160)
  description?: string | null;

  @IsIn(["PERCENT", "FIXED", "FREE_DELIVERY"])
  type: "PERCENT" | "FIXED" | "FREE_DELIVERY";

  @Type(() => Number) @IsInt() @Min(0) @Max(2_000_000)
  value: number;

  @Type(() => Number) @IsInt() @Min(0) @Max(5_000_000)
  minSubtotal: number;

  @Transform(emptyToNull) @IsOptional() @IsIn(ORDER_TYPES)
  orderType?: (typeof ORDER_TYPES)[number] | null;

  @Transform(({ value }) => (value === "" || value == null ? null : Number(value))) @IsOptional() @IsInt() @Min(1)
  maxUses?: number | null;

  @IsBoolean()
  firstOrderOnly: boolean;

  /** Días de Bogotá, ambos incluidos. */
  @Transform(emptyToNull) @IsOptional() @Matches(YMD, { message: "Fecha de inicio inválida" })
  startsOn?: string | null;

  @Transform(emptyToNull) @IsOptional() @Matches(YMD, { message: "Fecha de fin inválida" })
  endsOn?: string | null;

  @IsBoolean()
  active: boolean;
}
