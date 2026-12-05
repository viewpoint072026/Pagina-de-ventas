import { cx, formatCop } from "@/lib/format";

export function Price({ price, compareAtPrice, discountPercent, size = "sm" }: { price: number; compareAtPrice: number | null; discountPercent?: number; size?: "sm" | "lg" }) {
  const sale = compareAtPrice && compareAtPrice > price;
  return (
    <div className={cx("flex flex-wrap items-baseline gap-x-2", size === "lg" ? "text-2xl" : "text-sm")}>
      <span className={cx("font-semibold tabular-nums", sale ? "text-sale" : false)}>{formatCop(price)}</span>
      {sale && (
        <>
          <span className={cx("text-mute line-through tabular-nums", size === "lg" ? "text-base" : "text-xs")}>{formatCop(compareAtPrice)}</span>
          {discountPercent ? <span className={cx("font-semibold text-sale", size === "lg" ? "text-sm" : "text-[11px]")}>-{discountPercent}%</span> : null}
        </>
      )}
    </div>
  );
}
