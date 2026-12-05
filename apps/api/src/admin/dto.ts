import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from "class-validator";
import { trim } from "../auth/dto";

const upper = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() : value);
const emptyToNull = ({ value }: { value: unknown }) => (value === "" ? null : value);

export class ImageInputDto {
  @IsString() @MaxLength(1000) @Matches(/^(https:\/\/|http:\/\/localhost|http:\/\/127\.0\.0\.1)/, { message: "La URL de la imagen debe ser https" })
  url: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(160)
  alt?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(40)
  color?: string;
}

export class VariantInputDto {
  @IsOptional() @IsUUID()
  id?: string;

  @Transform(trim) @IsString() @Length(1, 12)
  size: string;

  @Transform(trim) @IsString() @Length(1, 40)
  color: string;

  @Matches(/^#[0-9a-fA-F]{6}$/, { message: "Color en formato #RRGGBB" })
  colorHex: string;

  @Type(() => Number) @IsInt() @Min(0) @Max(100000)
  stock: number;

  @IsOptional() @Transform(upper) @Matches(/^[A-Z0-9-]{3,40}$/, { message: "SKU: letras, números y guiones" })
  sku?: string;
}

export class ProductInputDto {
  @Transform(trim) @IsString() @Length(2, 120)
  name: string;

  @IsOptional() @Matches(/^[a-z0-9-]{2,80}$/, { message: "Slug: minúsculas, números y guiones" })
  slug?: string;

  @Transform(trim) @IsString() @Length(10, 5000)
  description: string;

  @IsOptional() @IsString({ each: true }) @ArrayMaxSize(20)
  details?: string[];

  @IsIn(["HOMBRE", "MUJER", "UNISEX"])
  gender: "HOMBRE" | "MUJER" | "UNISEX";

  @IsUUID()
  categoryId: string;

  @IsUUID()
  brandId: string;

  @IsOptional() @Transform(emptyToNull) @IsUUID()
  collectionId?: string | null;

  @Type(() => Number) @IsInt() @Min(1000) @Max(100_000_000)
  price: number;

  @IsOptional() @Transform(emptyToNull) @Type(() => Number) @IsInt() @Min(1000) @Max(100_000_000)
  compareAtPrice?: number | null;

  @IsOptional() @IsBoolean()
  isNew?: boolean;

  @IsOptional() @IsBoolean()
  isFeatured?: boolean;

  @IsOptional() @IsIn(["ACTIVE", "DRAFT", "ARCHIVED"])
  status?: "ACTIVE" | "DRAFT" | "ARCHIVED";

  @ValidateNested({ each: true }) @Type(() => ImageInputDto) @ArrayMaxSize(12)
  images: ImageInputDto[];

  @ValidateNested({ each: true }) @Type(() => VariantInputDto) @ArrayMaxSize(120)
  variants: VariantInputDto[];
}

export class ListQueryDto {
  @IsOptional() @IsString() @MaxLength(80)
  q?: string;

  @IsOptional() @IsString() @MaxLength(30)
  status?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Transform(({ value }) => value === "true" || value === "1" || value === true) @IsBoolean()
  low?: boolean;
}

export class TaxonomyDto {
  @Transform(trim) @IsString() @Length(2, 60)
  name: string;

  @IsOptional() @Matches(/^[a-z0-9-]{2,60}$/, { message: "Slug: minúsculas, números y guiones" })
  slug?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  description?: string;

  @IsOptional() @Transform(emptyToNull) @IsString() @MaxLength(1000)
  image?: string | null;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1000)
  sortOrder?: number;

  @IsOptional() @IsBoolean()
  featured?: boolean;
}

export class StockDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100000)
  stock?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(-100000) @Max(100000)
  delta?: number;
}

export class OrderStatusDto {
  @IsIn(["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"])
  status: "PENDING_PAYMENT" | "PAID" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";

  @IsOptional() @Transform(trim) @IsString() @MaxLength(60)
  trackingNumber?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(60)
  carrier?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  message?: string;
}

export class UserUpdateDto {
  @IsOptional() @IsIn(["CUSTOMER", "ADMIN"])
  role?: "CUSTOMER" | "ADMIN";

  @IsOptional() @IsIn(["ACTIVE", "SUSPENDED"])
  status?: "ACTIVE" | "SUSPENDED";
}

export class CouponDto {
  @Transform(upper) @Matches(/^[A-Z0-9_-]{3,40}$/, { message: "Código: letras, números, guiones (3-40)" })
  code: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(200)
  description?: string;

  @IsIn(["PERCENT", "FIXED"])
  type: "PERCENT" | "FIXED";

  @Type(() => Number) @IsInt() @Min(1) @Max(10_000_000)
  value: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  minSubtotal?: number;

  @IsOptional() @Transform(emptyToNull) @Type(() => Number) @IsInt() @Min(1)
  maxUses?: number | null;

  @IsOptional() @Transform(emptyToNull) @IsDateString()
  startsAt?: string | null;

  @IsOptional() @Transform(emptyToNull) @IsDateString()
  endsAt?: string | null;

  @IsOptional() @IsBoolean()
  active?: boolean;
}

export class HiddenDto {
  @IsBoolean()
  hidden: boolean;
}

export class HandledDto {
  @IsBoolean()
  handled: boolean;
}

export class StatsQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(7) @Max(365)
  days?: number;
}
