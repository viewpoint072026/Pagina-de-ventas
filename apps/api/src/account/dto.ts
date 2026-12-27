import { Transform } from "class-transformer";
import { IsBoolean, IsOptional, IsString, IsUUID, Length, Matches, MaxLength } from "class-validator";
import { PHONE_RULE, trim } from "../auth/dto";

export class UpdateProfileDto {
  @IsOptional() @Transform(trim) @IsString() @Length(1, 60)
  firstName?: string;

  @IsOptional() @Transform(trim) @IsString() @Length(1, 60)
  lastName?: string;

  @IsOptional() @Transform(trim) @Matches(PHONE_RULE, { message: "Teléfono inválido" })
  phone?: string;

  @IsOptional() @IsBoolean()
  marketingOptIn?: boolean;
}

export class AddressDto {
  @Transform(trim) @IsString() @Length(1, 30)
  label: string;

  @Transform(trim) @IsString() @Length(3, 120, { message: "Escribe el nombre de quien recibe" })
  fullName: string;

  @Transform(trim) @Matches(PHONE_RULE, { message: "Teléfono inválido" })
  phone: string;

  @Transform(trim) @IsString() @Length(5, 120, { message: "Escribe la dirección" })
  line1: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  line2?: string;

  @Transform(trim) @IsString() @Length(2, 80)
  city: string;

  @Transform(trim) @IsString() @Length(2, 60)
  department: string;

  @IsOptional() @Transform(trim) @Matches(/^\d{6}$/, { message: "Código postal de 6 dígitos" })
  postalCode?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  notes?: string;

  @IsOptional() @IsBoolean()
  isDefault?: boolean;
}

export class FavoriteDto {
  @IsUUID()
  productId: string;
}

export class MergeFavoritesDto {
  @IsUUID("all", { each: true })
  productIds: string[];
}
