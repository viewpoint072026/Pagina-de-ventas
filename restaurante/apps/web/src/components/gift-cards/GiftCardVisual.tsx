import { FlameIcon } from "@/components/icons";
import { cx, formatCop } from "@/lib/format";

/** Tarjeta de regalo dibujada (vista previa y resultado). */
export function GiftCardVisual({ restaurant, label, amount, to, from, message, code, className }: { restaurant: string; label: string; amount: number; to?: string; from?: string; message?: string; code?: string; className?: string }) {
  return (
    <div className={cx("relative aspect-[1.6/1] w-full overflow-hidden rounded-[18px] bg-carbon p-6 text-crema shadow-xl sm:p-8", className)}>
      <div aria-hidden className="absolute -right-16 -bottom-20 h-64 w-64 rounded-full bg-terracota/40 blur-3xl" />
      <div aria-hidden className="absolute -top-24 -left-10 h-48 w-48 rounded-full bg-oro/25 blur-3xl" />
      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between">
          <span className="font-display text-xl">{restaurant}</span>
          <FlameIcon className="h-6 w-6 text-oro" />
        </div>
        <p className="mt-auto text-[11px] font-semibold tracking-[0.2em] text-oro uppercase">{label}</p>
        <p className="h-display text-4xl text-crema sm:text-5xl">{formatCop(amount)}</p>
        <div className="mt-3 flex items-end justify-between gap-4 text-sm text-crema/80">
          <span className="min-w-0 truncate">{[to && `${to}`, from && `· ${from}`].filter(Boolean).join(" ")}</span>
          {code && <span className="shrink-0 font-mono tracking-widest text-crema">{code}</span>}
        </div>
        {message && <p className="mt-2 line-clamp-2 text-[13px] text-crema/70 italic">«{message}»</p>}
      </div>
    </div>
  );
}
