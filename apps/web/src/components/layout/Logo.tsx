import Link from "next/link";
import { SITE } from "@/lib/site";
import { cx } from "@/lib/format";

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  const [first, ...rest] = SITE.name.split(" ");
  return (
    <Link href="/" aria-label={`${SITE.name} – inicio`} className={cx("group inline-flex items-baseline gap-2 select-none", className)}>
      <span className={cx("font-display text-[17px] font-bold tracking-[0.32em] sm:text-[19px]", light ? "text-paper" : "text-ink")}>{first}</span>
      {rest.length > 0 && <span className={cx("hidden text-[10px] font-semibold uppercase tracking-[0.5em] sm:inline", light ? "text-steel-400" : "text-mute")}>{rest.join(" ")}</span>}
    </Link>
  );
}
