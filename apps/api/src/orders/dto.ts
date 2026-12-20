import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, ArrayMinSize, Equals, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from "class-validator";
import { PHONE_RULE, trim, trimLower } from "../auth/dto";

const upper = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() : value);

export class CartItemDto {
  @IsUUID()
  variantId: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(20)
  quantity: number;
}

export const SHIPPING_METHODS = ["STANDARD", "EXPRESS", "PICKUP"] as const;
export const PAYMENT_METHODS = ["WOMPI", "MERCADOPAGO", "PAYU", "COD"] as const;

export class QuoteDto {
  @ValidateNested({ each: true }) @Type(() => CartItemDto) @ArrayMaxSize(50)
  items: CartItemDto[];

  @IsOptional() @Transform(upper) @IsString() @MaxLength(40)
  couponCode?: string;

  @IsOptional() @IsIn(SHIPPING_METHODS)
  shippingMethod?: (typeof SHIPPING_METHODS)[number];

  @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  city?: string;
}

export class CustomerDto {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;

  @Transform(trim) @IsString() @Length(1, 60, { message: "Escribe tu nombre" })
  firstName: string;

  @Transform(trim) @IsString() @Length(1, 60, { message: "Escribe tus apellidos" })
  lastName: string;

  @Transform(trim) @Matches(PHONE_RULE, { message: "Teléfono inválido (celular de 10 dígitos)" })
  phone: string;

  @IsOptional() @IsIn(["CC", "CE", "NIT", "PP", "TI"])
  documentType?: string;

  @IsOptional() @Transform(trim) @Matches(/^[0-9A-Za-z-]{5,20}$/, { message: "Documento inválido" })
  documentNumber?: string;
}

export class ShippingAddressDto {
  @Transform(trim) @IsString() @Length(5, 120, { message: "Escribe la dirección de entrega" })
  line1: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  line2?: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe la ciudad" })
  city: string;

  @Transform(trim) @IsString() @Length(2, 60, { message: "Elige el departamento" })
  department: string;

  @IsOptional() @Transform(trim) @Matches(/^\d{6}$/, { message: "Código postal de 6 dígitos" })
  postalCode?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  notes?: string;
}

export class CreateOrderDto {
  @ValidateNested({ each: true }) @Type(() => CartItemDto) @ArrayMinSize(1, { message: "Tu carrito está vacío" }) @ArrayMaxSize(50)
  items: CartItemDto[];

  @ValidateNested() @Type(() => CustomerDto)
  customer: CustomerDto;

  @ValidateNested() @Type(() => ShippingAddressDto)
  address: ShippingAddressDto;

  @IsIn(SHIPPING_METHODS)
  shippingMethod: (typeof SHIPPING_METHODS)[number];

  @IsIn(PAYMENT_METHODS, { message: "Elige un método de pago" })
  paymentMethod: (typeof PAYMENT_METHODS)[number];

  @IsOptional() @Transform(upper) @IsString() @MaxLength(40)
  couponCode?: string;

  /** Guarda la dirección en la cuenta (solo con sesión). */
  @IsOptional() @IsBoolean()
  saveAddress?: boolean;

  @IsBoolean() @Equals(true, { message: "Debes aceptar los términos y condiciones" })
  acceptTerms: boolean;
}

export class OrderAccessDto {
  @IsString() @Length(20, 200)
  token: string;
}

export class SyncPaymentDto {
  @IsString() @Length(20, 200)
  token: string;

  /** Id de transacción que la pasarela añade a la URL de retorno. */
  @IsOptional() @IsString() @MaxLength(64)
  transactionId?: string;
}
