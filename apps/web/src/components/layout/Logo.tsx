import Link from "next/link";
import { SITE } from "@/lib/site";
import { cx } from "@/lib/format";

/** Conectores ("y", "&", "de") en peso ligero para que el nombre respire. */
const CONNECTORS = new Set(["y", "&", "de", "del", "la", "el"]);

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  const words = SITE.name.split(" ").filter(Boolean);
  return (
    <Link href="/" aria-label={`${SITE.name} – inicio`} className={cx("group inline-flex items-baseline gap-[0.6em] select-none font-display uppercase text-[15px] tracking-[0.3em] sm:text-[18px]", className)}>
      {words.map((w, i) => (
        <span
          key={i}
          className={cx(
            CONNECTORS.has(w.toLowerCase()) ? "text-[0.85em] font-normal" : "font-bold",
            CONNECTORS.has(w.toLowerCase()) ? (light ? "text-steel-300" : "text-ink/55") : light ? "text-paper" : "text-ink",
          )}
        >
          {w}
        </span>
      ))}
    </Link>
  );
}
