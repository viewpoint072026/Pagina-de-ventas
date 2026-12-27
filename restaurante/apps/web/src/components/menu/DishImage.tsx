import Image from "next/image";
import { API_URL } from "@/lib/api";
import { cx } from "@/lib/format";
import { isOptimizable } from "@/lib/menu";
import { FlameIcon } from "../icons";

/**
 * Foto de un plato que llena su contenedor (que debe ser `relative` y tener alto). Sin foto, muestra
 * un fondo con el ícono de la marca para que la carta no tenga huecos.
 */
export function DishImage({ src, alt, sizes, priority, className }: { src: string | null; alt: string; sizes: string; priority?: boolean; className?: string }) {
  if (!src) {
    return (
      <div className={cx("absolute inset-0 grid place-items-center bg-surface-2 text-muted/50", className)} aria-hidden>
        <FlameIcon className="h-10 w-10" strokeWidth={1.2} />
      </div>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} fetchPriority={priority ? "high" : undefined} unoptimized={!isOptimizable(src, API_URL)} className={cx("object-cover", className)} />;
}
