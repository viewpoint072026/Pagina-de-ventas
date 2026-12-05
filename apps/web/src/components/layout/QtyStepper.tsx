"use client";

import { MinusIcon, PlusIcon } from "../icons";
import { cx } from "@/lib/format";

export function QtyStepper({ value, max, onChange, small }: { value: number; max: number; onChange: (n: number) => void; small?: boolean }) {
  const h = small ? "h-8" : "h-12";
  return (
    <div className={cx("inline-flex items-center border border-line bg-white", h)}>
      <button type="button" className={cx("flex items-center justify-center px-2.5 disabled:opacity-30", h)} onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Restar una unidad">
        <MinusIcon className="h-3.5 w-3.5" />
      </button>
      <span className={cx("min-w-7 text-center font-semibold tabular-nums", small ? "text-xs" : "text-sm")} aria-live="polite">
        {value}
      </span>
      <button type="button" className={cx("flex items-center justify-center px-2.5 disabled:opacity-30", h)} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Sumar una unidad">
        <PlusIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
