"use client";

import { MinusIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { MAX_QUANTITY } from "@/lib/orders";

/** Cantidad con botones. Con `removable`, bajar de 1 quita el plato. */
export function QtyStepper({ value, onChange, name, removable }: { value: number; onChange: (n: number) => void; name: string; removable?: boolean }) {
  const { t } = useI18n();
  const last = value <= 1;
  const btn = "grid h-10 w-10 place-items-center rounded-btn hover:bg-surface-2 disabled:opacity-40";
  return (
    <div role="group" aria-label={fill(t.orders.quantityOf, { name })} className="inline-flex shrink-0 items-center rounded-btn border border-line bg-surface">
      <button type="button" className={btn} disabled={last && !removable} aria-label={last && removable ? t.orders.remove : t.orders.less} onClick={() => onChange(value - 1)}>
        {last && removable ? <TrashIcon className="h-4 w-4" /> : <MinusIcon className="h-4 w-4" />}
      </button>
      <span aria-live="polite" className="w-6 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" className={btn} disabled={value >= MAX_QUANTITY} aria-label={t.orders.more} onClick={() => onChange(value + 1)}>
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
