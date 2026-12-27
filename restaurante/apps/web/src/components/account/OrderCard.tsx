"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/events/ui";
import { DishImage } from "@/components/menu/DishImage";
import { useCart } from "@/components/orders/CartProvider";
import type { ClientDictionary } from "@/i18n/client";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import type { Reorder } from "@/lib/account";
import { api, errorMessage } from "@/lib/api";
import { cx, formatCop } from "@/lib/format";
import { orderWhen, type TrackedOrder } from "@/lib/orders";

export type MyOrder = TrackedOrder & { token: string };

function statusLabel(o: MyOrder, t: ClientDictionary) {
  const tr = t.orders.tracking;
  if (o.status === "PENDING_PAYMENT" || o.status === "CANCELLED" || o.status === "REFUNDED") return t.account.orders.status[o.status];
  return o.status === "DELIVERED" && o.type === "PICKUP" ? tr.pickedUp : tr.steps[o.status];
}

/** Pedido de la cuenta con su estado, el enlace de seguimiento y «Volver a pedir». */
export function OrderCard({ order: o }: { order: MyOrder }) {
  const { t, lang, href } = useI18n();
  const a = t.account.orders;
  const router = useRouter();
  const { count, replace } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState<Reorder | null>(null);
  const live = !["DELIVERED", "CANCELLED", "REFUNDED"].includes(o.status);
  const dishes = o.items.slice(0, 3).map((i) => `${i.quantity} × ${i.name}`).join(", ");

  const go = (r: Reorder) => {
    replace(r);
    router.push(href("/pedidos/pagar"));
  };
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<Reorder>(`/me/orders/${encodeURIComponent(o.number)}/reorder?lang=${lang}`);
      // Sin novedades y con el pedido vacío, directo a pagar; si no, primero se muestra lo que hay que saber.
      if (r.lines.length && !r.unavailable.length && !r.changed.length && !count) go(r);
      else setReady(r);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold first-letter:uppercase">{orderWhen(o.createdAt, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <p className="mt-0.5 text-[13px] text-muted">{o.number} · {o.type === "DELIVERY" ? t.orders.delivery : t.orders.pickup} · {o.location.name}</p>
        </div>
        <span className={cx("tag", o.status === "CANCELLED" ? "bg-danger/10 text-danger" : live ? "bg-oro/20 text-fg" : "bg-ok/12 text-ok")}>{statusLabel(o, t)}</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="flex shrink-0 -space-x-3">
          {o.items.slice(0, 3).map((i, n) => <span key={n} className="relative h-12 w-12 overflow-hidden rounded-full border-2 border-surface bg-surface-2"><DishImage src={i.image} alt="" sizes="48px" /></span>)}
        </div>
        <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">{dishes}{o.items.length > 3 ? ` ${fill(a.more, { n: String(o.items.length - 3) })}` : ""}</p>
        <p className="shrink-0 font-semibold tabular-nums">{formatCop(o.total)}</p>
      </div>

      {error && <div className="mt-4"><FormError message={error} /></div>}
      {ready ? (
        <div role="status" className="mt-5 space-y-3 rounded-card bg-surface-2/60 p-4 text-sm">
          {ready.lines.length === 0 ? <p>{a.nothing}</p> : (
            <>
              {ready.unavailable.length > 0 && <p>{fill(a.unavailable, { dishes: ready.unavailable.join(", ") })}</p>}
              {ready.changed.length > 0 && <p>{fill(a.changed, { dishes: ready.changed.join(", ") })}</p>}
              {count > 0 && <p className="font-semibold">{a.replaceQuestion}</p>}
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {ready.lines.length > 0
              ? <button type="button" className="btn-primary btn-sm" onClick={() => go(ready)}>{count > 0 ? a.replace : a.continue}</button>
              : <Link href={href("/pedidos")} className="btn-primary btn-sm">{t.orders.seeMenu}</Link>}
            <button type="button" className="btn-ghost btn-sm" onClick={() => setReady(null)}>{count > 0 && ready.lines.length > 0 ? a.keep : t.account.cancel}</button>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={cx("btn-sm", live ? "btn-outline order-2" : "btn-primary")} disabled={busy} onClick={start}>{busy ? a.preparing : a.reorder}</button>
          <Link href={`${href("/pedidos/seguimiento")}?pedido=${encodeURIComponent(o.number)}&token=${encodeURIComponent(o.token)}`} className={cx("btn-sm", live ? "btn-primary" : "btn-outline")}>{live ? a.track : a.detail}</Link>
        </div>
      )}
    </article>
  );
}
