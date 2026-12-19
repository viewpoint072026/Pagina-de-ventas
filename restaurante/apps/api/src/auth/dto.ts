import { Transform } from "class-transformer";
import { Equals, IsBoolean, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from "class-validator";

export const trimLower = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toLowerCase() : value);
export const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

/** Mínimo 8 caracteres, al menos una letra y un número. */
export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;
const PASSWORD_MSG = "La contraseña debe tener mínimo 8 caracteres, con letras y números";
/** Celular colombiano (10 dígitos, empieza por 3) o fijo con indicativo, con o sin +57. */
export const PHONE_RULE = /^(\+?57)?\s?(3\d{9}|60\d{8})$/;

export class RegisterDto {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" }) @MaxLength(254)
  email: string;

  @IsString() @Matches(PASSWORD_RULE, { message: PASSWORD_MSG })
  password: string;

  @Transform(trim) @IsString() @Length(1, 60, { message: "Escribe tu nombre" })
  firstName: string;

  @Transform(trim) @IsString() @Length(1, 60, { message: "Escribe tus apellidos" })
  lastName: string;

  @Transform(trim) @IsOptional() @Matches(PHONE_RULE, { message: "Teléfono inválido" })
  phone?: string;

  @IsBoolean() @Equals(true, { message: "Debes aceptar los términos y la política de privacidad" })
  acceptTerms: boolean;

  @IsOptional() @IsBoolean()
  marketingOptIn?: boolean;

  /** Idioma de los correos. */
  @IsOptional() @IsIn(["es", "en"])
  locale?: "es" | "en";
}

export class LoginDto {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" })
  email: string;

  @IsString() @Length(1, 128)
  password: string;
}

export class ForgotPasswordDto {
  @Transform(trimLower) @IsEmail({}, { message: "Correo electrónico inválido" })
  email: string;
}

export class ResetPasswordDto {
  @IsString() @Length(20, 200)
  token: string;

  @IsString() @Matches(PASSWORD_RULE, { message: PASSWORD_MSG })
  password: string;
}

export class ChangePasswordDto {
  @IsString() @Length(1, 128)
  currentPassword: string;

  @IsString() @Matches(PASSWORD_RULE, { message: PASSWORD_MSG })
  newPassword: string;
}
