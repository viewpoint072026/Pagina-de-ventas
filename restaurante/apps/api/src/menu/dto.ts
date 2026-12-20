import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from "class-validator";
import { trim } from "../auth/dto";

const emptyToNull = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() || null : value);
/** Identificador opcional: vacío = se arma con el nombre. */
const slugInput = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toLowerCase() || undefined : value);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const url = { protocols: ["https", "http"], require_protocol: true, require_tld: false };

export const DISH_TAGS = ["VEGETARIANO", "VEGANO", "SIN_GLUTEN", "PICANTE", "NUEVO", "MAS_PEDIDO"] as const;
export const ALLERGENS = ["GLUTEN", "LACTEOS", "HUEVO", "FRUTOS_SECOS", "MANI", "SOYA", "PESCADO", "MARISCOS", "AJONJOLI", "MOSTAZA", "APIO", "SULFITOS"] as const;
export const MEAL_SERVICES = ["CAFE", "ALMUERZO", "CENA"] as const;
const MAX_PRICE = 10_000_000;

export class MenuQueryDto {
  @IsOptional() @IsIn(["es", "en"])
  lang?: "es" | "en";
}

export class CategoryDto {
  @Transform(trim) @IsString() @Length(2, 60, { message: "El nombre de la categoría debe tener entre 2 y 60 caracteres" })
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(60)
  nameEn?: string | null;

  /** Si no llega, se arma con el nombre. */
  @Transform(slugInput) @IsOptional() @Matches(SLUG, { message: "El identificador solo admite minúsculas, números y guiones" }) @Length(2, 60)
  slug?: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(300)
  description?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(300)
  descriptionEn?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de la foto inválida" }) @MaxLength(500)
  image?: string | null;

  @IsArray() @ArrayUnique() @IsIn(MEAL_SERVICES, { each: true, message: "Horario inválido" })
  services: (typeof MEAL_SERVICES)[number][];

  @IsBoolean()
  active: boolean;
}

export class CategoryOrderDto {
  @IsArray() @ArrayMaxSize(100) @IsUUID("4", { each: true })
  ids: string[];
}

export class ModifierOptionDto {
  @Transform(trim) @IsString() @Length(1, 60, { message: "Cada opción necesita un nombre" })
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(60)
  nameEn?: string | null;

  @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000)
  priceDelta: number;

  @IsBoolean()
  isDefault: boolean;
}

export class ModifierGroupDto {
  @Transform(trim) @IsString() @Length(1, 60, { message: "Cada grupo de opciones necesita un nombre" })
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(60)
  nameEn?: string | null;

  @Type(() => Number) @IsInt() @Min(0) @Max(20)
  minSelect: number;

  @Type(() => Number) @IsInt() @Min(1) @Max(20)
  maxSelect: number;

  @ValidateNested({ each: true }) @Type(() => ModifierOptionDto) @ArrayMaxSize(30)
  options: ModifierOptionDto[];
}

export class DishLocationDto {
  @IsUUID("4")
  locationId: string;

  /** Precio propio en esa sede (vacío = el precio general). */
  @Transform(emptyToNull) @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE)
  price?: number | null;
}

export class DishDto {
  @IsUUID("4", { message: "Elige una categoría" })
  categoryId: string;

  @Transform(trim) @IsString() @Length(2, 80, { message: "El nombre del plato debe tener entre 2 y 80 caracteres" })
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  nameEn?: string | null;

  @Transform(slugInput) @IsOptional() @Matches(SLUG, { message: "El identificador solo admite minúsculas, números y guiones" }) @Length(2, 80)
  slug?: string;

  @Transform(trim) @IsString() @Length(2, 400, { message: "Escribe una descripción (hasta 400 caracteres)" })
  description: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(400)
  descriptionEn?: string | null;

  @Type(() => Number) @IsInt({ message: "El precio debe ser un número entero en pesos" }) @Min(0) @Max(MAX_PRICE)
  price: number;

  @Transform(emptyToNull) @IsOptional() @IsUrl(url, { message: "URL de la foto inválida" }) @MaxLength(500)
  image?: string | null;

  @IsArray() @ArrayUnique() @IsIn(DISH_TAGS, { each: true, message: "Etiqueta inválida" })
  tags: (typeof DISH_TAGS)[number][];

  @IsArray() @ArrayUnique() @IsIn(ALLERGENS, { each: true, message: "Alérgeno inválido" })
  allergens: (typeof ALLERGENS)[number][];

  @IsArray() @ArrayUnique() @IsIn(MEAL_SERVICES, { each: true, message: "Horario inválido" })
  services: (typeof MEAL_SERVICES)[number][];

  @Transform(emptyToNull) @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(5000)
  calories?: number | null;

  @IsBoolean()
  isDishOfMonth: boolean;

  @IsBoolean()
  active: boolean;

  /** Sedes donde se vende (vacío = todas). */
  @ValidateNested({ each: true }) @Type(() => DishLocationDto) @ArrayMaxSize(50)
  locations: DishLocationDto[];

  @ValidateNested({ each: true }) @Type(() => ModifierGroupDto) @ArrayMaxSize(12)
  modifierGroups: ModifierGroupDto[];
}

export class DishStatusDto {
  @IsOptional() @IsBoolean()
  active?: boolean;

  /** true = «agotado hoy» hasta las 5:00 del día siguiente; false = vuelve a la venta. */
  @IsOptional() @IsBoolean()
  soldOut?: boolean;

  @IsOptional() @IsBoolean()
  isDishOfMonth?: boolean;
}

export class DishListDto {
  @Transform(trim) @IsOptional() @IsString() @MaxLength(80)
  q?: string;

  @IsOptional() @IsUUID("4")
  category?: string;

  @IsOptional() @IsIn(["active", "inactive", "soldOut"])
  status?: "active" | "inactive" | "soldOut";
}

export class TastingCourseDto {
  @Transform(trim) @IsString() @Length(2, 80, { message: "Cada tiempo necesita un nombre" })
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  nameEn?: string | null;

  @Transform(trim) @IsString() @Length(2, 300, { message: "Describe cada tiempo" })
  description: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(300)
  descriptionEn?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  pairing?: string | null;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(80)
  pairingEn?: string | null;
}

export class TastingMenuDto {
  @Transform(trim) @IsString() @Length(2, 100)
  name: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(100)
  nameEn?: string | null;

  @Transform(slugInput) @IsOptional() @Matches(SLUG, { message: "El identificador solo admite minúsculas, números y guiones" }) @Length(2, 80)
  slug?: string;

  @Transform(trim) @IsString() @Length(2, 600)
  description: string;

  @Transform(emptyToNull) @IsOptional() @IsString() @MaxLength(600)
  descriptionEn?: string | null;

  @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE)
  price: number;

  @Transform(emptyToNull) @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE)
  pairingPrice?: number | null;

  @IsBoolean()
  active: boolean;

  @ValidateNested({ each: true }) @Type(() => TastingCourseDto) @ArrayMaxSize(20)
  courses: TastingCourseDto[];
}
