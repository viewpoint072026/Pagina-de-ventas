import Link from "next/link";
import { cx } from "@/lib/format";
import { FlameIcon } from "../icons";

/**
 * Marca: el logo subido en el panel o, si no hay, la llama + nombre en la tipografía de títulos del tema.
 */
export function Logo({ name, logoUrl, href, homeLabel, className, onInverse }: { name: string; logoUrl?: string | null; href: string; homeLabel: string; className?: string; onInverse?: boolean }) {
  if (logoUrl) {
    return (
      <Link href={href} aria-label={`${name} – ${homeLabel}`} className={cx("inline-flex items-center select-none", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- logo de tamaño fijo, puede ser SVG o venir de la API */}
        <img src={logoUrl} alt={name} className={cx("h-10 w-auto max-w-[180px] object-contain", onInverse && "rounded-btn bg-on-inverse/95 p-1")} />
      </Link>
    );
  }
  return (
    <Link href={href} aria-label={`${name} – ${homeLabel}`} className={cx("group inline-flex items-center gap-2 select-none", className)}>
      <span className={cx("grid h-9 w-9 place-items-center rounded-full transition-transform duration-500 group-hover:-rotate-6", onInverse ? "bg-on-inverse/10 text-highlight" : "bg-primary text-on-primary")}>
        <FlameIcon className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <span className={cx("h-display text-[22px] leading-none sm:text-2xl", onInverse ? "text-on-inverse" : "text-fg")}>{name}</span>
    </Link>
  );
}
