"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { cx, formatCop } from "@/lib/format";

type Values = { subtotal: number; deliveryFee: number | null; discount: number; coupon: string | null; tip: number; total: number; giftCard: number; due: number };

/** Desglose del pedido: lo usan el pago y el seguimiento. */
export function Totals({ values: v, delivery, className }: { values: Values; delivery: boolean; className?: string }) {
  const { t } = useI18n();
  const o = t.orders;
  const rows: [string, string][] = [[o.subtotal, formatCop(v.subtotal)]];
  if (delivery) rows.push([o.deliveryFee, v.deliveryFee === null ? o.feePending : v.deliveryFee === 0 ? o.free : formatCop(v.deliveryFee)]);
  if (v.discount) rows.push([`${o.discount}${v.coupon ? ` (${v.coupon})` : ""}`, `− ${formatCop(v.discount)}`]);
  if (v.tip) rows.push([o.tip, formatCop(v.tip)]);
  if (v.giftCard) rows.push([o.giftCard, `− ${formatCop(v.giftCard)}`]);
  return (
    <dl className={cx("space-y-2 text-sm", className)}>
      {rows.map(([k, val]) => (
        <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="tabular-nums">{val}</dd></div>
      ))}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="font-semibold">{v.giftCard ? o.due : o.total}</dt>
        <dd className="h-display text-2xl tabular-nums">{formatCop(v.due)}</dd>
      </div>
    </dl>
  );
}
