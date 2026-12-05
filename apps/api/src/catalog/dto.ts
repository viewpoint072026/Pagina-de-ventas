import { Transform, Type } from "class-transformer";
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from "class-validator";

const csv = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20) : Array.isArray(value) ? value : undefined;

export const SORTS = ["relevancia", "popularidad", "novedades", "precio-asc", "precio-desc", "valoracion"] as const;
export type Sort = (typeof SORTS)[number];

export class ProductQueryDto {
  @IsOptional() @IsString() @MaxLength(80)
  q?: string;

  @IsOptional() @Transform(csv) @IsString({ each: true })
  categoria?: string[];

  @IsOptional() @Transform(csv) @IsIn(["hombre", "mujer", "unisex"], { each: true })
  genero?: string[];

  @IsOptional() @Transform(csv) @IsString({ each: true })
  marca?: string[];

  @IsOptional() @IsString() @MaxLength(80)
  coleccion?: string;

  @IsOptional() @Transform(csv) @IsString({ each: true })
  talla?: string[];

  @IsOptional() @Transform(csv) @IsString({ each: true })
  color?: string[];

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  min?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  max?: number;

  @IsOptional() @Transform(({ value }) => value === true || value === "true" || value === "1") @IsBoolean()
  disponible?: boolean;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5)
  valoracion?: number;

  @IsOptional() @IsIn(["nuevo", "oferta", "destacado"])
  etiqueta?: "nuevo" | "oferta" | "destacado";

  @IsOptional() @IsIn(SORTS)
  orden?: Sort;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  pagina?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(60)
  porPagina?: number;

  /** Ids concretos (favoritos invitados, vistos recientemente). */
  @IsOptional() @Transform(csv) @IsString({ each: true })
  ids?: string[];
}

export class SuggestQueryDto {
  @IsString() @Length(1, 80)
  q: string;
}

export class ReviewDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(5)
  rating: number;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value)) @IsString() @Length(3, 80, { message: "El título debe tener entre 3 y 80 caracteres" })
  title: string;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value)) @IsString() @Length(10, 1500, { message: "La reseña debe tener entre 10 y 1500 caracteres" })
  body: string;
}

export class PageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  pagina?: number;
}
