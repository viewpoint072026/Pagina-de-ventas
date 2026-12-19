import Link from "next/link";
import { cx } from "@/lib/format";
import { SITE } from "@/lib/site";
import { FlameIcon } from "../icons";

/** Marca: llama + nombre en la tipografía de títulos del tema. */
export function Logo({ href, homeLabel, className, onInverse }: { href: string; homeLabel: string; className?: string; onInverse?: boolean }) {
  return (
    <Link href={href} aria-label={`${SITE.name} – ${homeLabel}`} className={cx("group inline-flex items-center gap-2 select-none", className)}>
      <span className={cx("grid h-9 w-9 place-items-center rounded-full transition-transform duration-500 group-hover:-rotate-6", onInverse ? "bg-on-inverse/10 text-highlight" : "bg-primary text-on-primary")}>
        <FlameIcon className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <span className={cx("h-display text-[22px] leading-none sm:text-2xl", onInverse ? "text-on-inverse" : "text-fg")}>{SITE.name}</span>
    </Link>
  );
}
