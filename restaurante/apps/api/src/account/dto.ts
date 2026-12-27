import { Transform } from "class-transformer";
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from "class-validator";
import { PHONE_RULE, trim } from "../auth/dto";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
/** «300 123 4567» y «300-123-4567» se guardan como 3001234567. */
const phoneDigits = ({ value }: { value: unknown }) => (typeof value === "string" ? value.replace(/[\s().-]/g, "") || null : value);

export class LangDto {
  @IsOptional() @IsIn(["es", "en"])
  lang?: "es" | "en";
}

export class ProfileDto {
  @Transform(trim) @IsString() @Length(1, 60, { message: "Escribe tu nombre" })
  firstName: string;

  @Transform(trim) @IsString() @Length(1, 60, { message: "Escribe tus apellidos" })
  lastName: string;

  @Transform(phoneDigits) @IsOptional() @Matches(PHONE_RULE, { message: "Teléfono inválido: escribe un celular de 10 dígitos" })
  phone?: string | null;

  /** Idioma de los correos. */
  @IsIn(["es", "en"])
  locale: "es" | "en";

  @IsBoolean()
  marketingOptIn: boolean;
}

export class AddressDto {
  @Transform(trim) @IsString() @Length(1, 40, { message: "Ponle un nombre a la dirección (Casa, Oficina…)" })
  label: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe quién recibe" })
  fullName: string;

  @Transform(phoneDigits) @Matches(PHONE_RULE, { message: "Teléfono inválido: escribe un celular de 10 dígitos" })
  phone: string;

  @Transform(trim) @IsString() @Length(5, 160, { message: "Escribe la dirección" })
  line1: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(120)
  line2?: string | null;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Escribe el barrio" })
  neighborhood: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Elige la ciudad" })
  city: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "Elige el departamento" })
  department: string;

  /** Indicaciones para quien entrega. */
  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(400)
  notes?: string | null;

  @IsOptional() @IsBoolean()
  isDefault?: boolean;
}
