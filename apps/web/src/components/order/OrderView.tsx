import Image from "next/image";
import Link from "next/link";
import type { Order, OrderStatus } from "@/lib/types";
import { cx, formatCop, formatDateTime } from "@/lib/format";

const FLOW: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED"];
const FLOW_LABEL: Record<string, string> = { PENDING_PAYMENT: "Recibido", PAID: "Pagado", PROCESSING: "En preparación", SHIPPED: "Enviado", DELIVERED: "Entregado" };

export function StatusBadge({ status, label }: { status: OrderStatus; label: string }) {
  const tone =
    status === "DELIVERED" || status === "PAID" ? "bg-ok/10 text-ok" : status === "CANCELLED" || status === "REFUNDED" ? "bg-sale/10 text-sale" : status === "SHIPPED" ? "bg-ink text-paper" : "bg-bone text-ink";
  return <span className={cx("badge h-7 px-3", tone)}>{label}</span>;
}

export function OrderTimeline({ order }: { order: Order }) {
  if (order.status === "CANCELLED" || order.status === "REFUNDED") return null;
  // Contra entrega no pasa por "Pagado".
  const flow = order.paymentMethod === "COD" ? FLOW.filter((s) => s !== "PAID") : FLOW;
  const idx = Math.max(0, flow.indexOf(order.status === "PAID" && order.paymentMethod === "COD" ? "PROCESSING" : order.status));
  return (
    <ol className="grid grid-cols-4 gap-2 sm:grid-cols-5" style={{ gridTemplateColumns: `repeat(${flow.length}, minmax(0, 1fr))` }}>
      {flow.map((s, i) => (
        <li key={s} className="text-center">
          <div className={cx("h-[3px] w-full transition-colors", i <= idx ? "bg-ink" : "bg-line")} />
          <p className={cx("mt-2 text-[10px] font-semibold uppercase tracking-[0.14em]", i <= idx ? "text-ink" : "text-steel-400")}>{FLOW_LABEL[s]}</p>
        </li>
      ))}
    </ol>
  );
}

export function OrderView({ order: o }: { order: Order }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div>
        <OrderTimeline order={o} />
        {o.trackingNumber && (
          <p className="mt-6 border border-line bg-white px-5 py-4 text-sm">
            Guía de envío{o.carrier ? ` (${o.carrier})` : ""}: <strong>{o.trackingNumber}</strong>
          </p>
        )}
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {o.items.map((i) => (
            <li key={i.id} className="flex gap-4 py-5">
              <Link href={`/producto/${i.productSlug}`} className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden bg-bone">
                {i.image && <Image src={i.image} alt={i.name} fill sizes="80px" className="object-cover" />}
              </Link>
              <div className="flex-1 text-sm">
                <Link href={`/producto/${i.productSlug}`} className="font-medium">
                  {i.name}
                </Link>
                <p className="text-xs text-mute">
                  {i.color} · Talla {i.size} · {i.quantity} × {formatCop(i.unitPrice)}
                </p>
                <p className="text-[11px] text-steel-500">SKU {i.sku}</p>
              </div>
              <p className="text-sm font-semibold tabular-nums">{formatCop(i.total)}</p>
            </li>
          ))}
        </ul>
        {o.events.length > 0 && (
          <div className="mt-8">
            <p className="eyebrow mb-4">Historial</p>
            <ul className="space-y-3 border-l border-line pl-5">
              {o.events.map((e, k) => (
                <li key={k} className="relative text-sm">
                  <span className="absolute -left-[23.5px] top-1.5 h-2 w-2 rounded-full bg-ink" />
                  <p>{e.message}</p>
                  <p className="text-xs text-mute">{formatDateTime(e.createdAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <aside className="space-y-6 text-sm">
        <div className="border border-line bg-white p-5">
          <p className="eyebrow mb-3">Resumen</p>
          <div className="space-y-2">
            <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatCop(o.subtotal)}</span></div>
            {o.discount > 0 && <div className="flex justify-between text-ok"><span>Descuento {o.couponCode}</span><span className="tabular-nums">-{formatCop(o.discount)}</span></div>}
            <div className="flex justify-between"><span>{o.shippingLabel}</span><span className="tabular-nums">{o.shippingCost ? formatCop(o.shippingCost) : "Gratis"}</span></div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold"><span>Total</span><span className="tabular-nums">{formatCop(o.total)}</span></div>
          </div>
        </div>
        <div className="border border-line bg-white p-5">
          <p className="eyebrow mb-3">Entrega</p>
          <p className="font-medium">{o.firstName} {o.lastName}</p>
          <p className="text-mute">{o.line1}{o.line2 ? `, ${o.line2}` : ""}</p>
          <p className="text-mute">{o.city}, {o.department}</p>
          <p className="text-mute">{o.phone}</p>
        </div>
        <div className="border border-line bg-white p-5">
          <p className="eyebrow mb-3">Pago</p>
          <p>{o.paymentLabel}</p>
          <p className="text-xs text-mute">
            {o.paymentStatus === "APPROVED" ? "Aprobado" : o.paymentStatus === "PENDING" ? (o.paymentMethod === "COD" ? "Se paga al recibir" : "Pendiente") : o.paymentStatus === "DECLINED" ? "Rechazado" : o.paymentStatus === "REFUNDED" ? "Reembolsado" : "No completado"}
          </p>
        </div>
      </aside>
    </div>
  );
}
