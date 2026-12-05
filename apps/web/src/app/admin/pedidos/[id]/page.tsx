"use client";

import Image from "next/image";
import Link from "next/link";
import { use, useState } from "react";
import { AdminTitle, ErrorBox, Loading, PAYMENT_METHOD, PAYMENT_STATUS, Panel, useAdminData } from "@/components/admin/ui";
import { StatusBadge } from "@/components/order/OrderView";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { formatCop, formatDateTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

type AdminOrder = {
  id: string; number: string; createdAt: string; email: string; firstName: string; lastName: string; phone: string;
  documentType: string | null; documentNumber: string | null; line1: string; line2: string | null; city: string; department: string;
  postalCode: string | null; notes: string | null; shippingMethod: string; shippingCost: number; subtotal: number; discount: number; total: number;
  couponCode: string | null; status: OrderStatus; statusLabel: string; paymentMethod: string; paymentStatus: string; paymentReference: string;
  providerTransactionId: string | null; paymentExpiresAt: string | null; trackingNumber: string | null; carrier: string | null;
  user: { id: string; email: string } | null;
  items: { id: string; productId: string; name: string; sku: string; size: string; color: string; image: string | null; unitPrice: number; quantity: number; total: number }[];
  events: { id: string; type: string; status: OrderStatus | null; message: string | null; createdAt: string }[];
  nextStatuses: { status: OrderStatus; label: string }[];
};

const SHIPPING: Record<string, string> = { STANDARD: "Envío estándar", EXPRESS: "Envío express", PICKUP: "Recoger en tienda" };

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: o, error, setData } = useAdminData<AdminOrder>(`/admin/orders/${id}`);
  const { notify } = useToast();
  const [next, setNext] = useState("");
  const [tracking, setTracking] = useState("");
  const [carrier, setCarrier] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!o || !next) return;
    if (["CANCELLED", "REFUNDED"].includes(next) && !window.confirm("Esta acción devuelve el stock y notifica al cliente. ¿Continuar?")) return;
    setBusy(true);
    setFormError(null);
    try {
      const updated = await api<AdminOrder>(`/admin/orders/${o.id}/status`, {
        method: "PATCH",
        json: { status: next, ...(tracking ? { trackingNumber: tracking } : {}), ...(carrier ? { carrier } : {}), ...(message ? { message } : {}) },
      });
      setData(updated);
      setNext("");
      setMessage("");
      notify(`Pedido actualizado: ${updated.statusLabel}`, { tone: "success" });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!o) return <><ErrorBox message={error} />{!error && <Loading />}</>;

  return (
    <>
      <AdminTitle title={`Pedido ${o.number}`} subtitle={formatDateTime(o.createdAt)} actions={<StatusBadge status={o.status} label={o.statusLabel} />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Panel title={`Artículos (${o.items.length})`}>
            <ul className="divide-y divide-line">
              {o.items.map((it) => (
                <li key={it.id} className="flex items-center gap-4 py-3 text-sm">
                  <span className="relative h-16 w-13 shrink-0 overflow-hidden bg-bone">{it.image && <Image src={it.image} alt="" fill sizes="52px" className="object-cover" />}</span>
                  <div className="flex-1">
                    <Link href={`/admin/productos/${it.productId}`} className="font-medium hover:underline">{it.name}</Link>
                    <p className="text-xs text-mute">{it.color} · Talla {it.size} · <span className="font-mono">{it.sku}</span></p>
                  </div>
                  <span className="text-mute tabular-nums">{it.quantity} × {formatCop(it.unitPrice)}</span>
                  <span className="w-28 text-right font-medium tabular-nums">{formatCop(it.total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
              <Row k="Subtotal" v={formatCop(o.subtotal)} />
              {o.discount > 0 && <Row k={`Descuento${o.couponCode ? ` (${o.couponCode})` : ""}`} v={`−${formatCop(o.discount)}`} />}
              <Row k={SHIPPING[o.shippingMethod] ?? "Envío"} v={o.shippingCost ? formatCop(o.shippingCost) : "Gratis"} />
              <div className="flex justify-between pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatCop(o.total)}</dd></div>
            </dl>
          </Panel>
          <Panel title="Historial">
            <ol className="space-y-3 text-sm">
              {o.events.map((ev) => (
                <li key={ev.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ink" />
                  <div>
                    <p>{ev.message ?? ev.type}</p>
                    <p className="text-xs text-mute">{formatDateTime(ev.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-6">
          {o.nextStatuses.length > 0 && (
            <Panel title="Cambiar estado">
              <form onSubmit={change} className="space-y-3">
                <ErrorBox message={formError} />
                <select required value={next} onChange={(e) => setNext(e.target.value)} className="field" aria-label="Nuevo estado">
                  <option value="">Selecciona…</option>
                  {o.nextStatuses.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
                </select>
                {next === "SHIPPED" && (
                  <>
                    <input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Transportadora (ej: Servientrega)" className="field" />
                    <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Número de guía" className="field" />
                  </>
                )}
                <input value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} placeholder="Nota para el historial (opcional)" className="field" />
                <button disabled={busy || !next} className="btn-primary btn-sm w-full">{busy ? "Guardando…" : "Actualizar y notificar"}</button>
                <p className="text-xs text-mute">El cliente recibe un correo con el nuevo estado.</p>
              </form>
            </Panel>
          )}
          <Panel title="Cliente">
            <p className="text-sm font-medium">{o.firstName} {o.lastName}</p>
            <p className="text-sm text-mute">{o.email}</p>
            <p className="text-sm text-mute">{o.phone}</p>
            {o.documentNumber && <p className="text-sm text-mute">{o.documentType} {o.documentNumber}</p>}
            <p className="mt-2 text-xs text-mute">{o.user ? "Cliente registrado" : "Compra como invitado"}</p>
          </Panel>
          <Panel title="Entrega">
            <p className="text-sm">{o.line1}{o.line2 && `, ${o.line2}`}</p>
            <p className="text-sm text-mute">{o.city}, {o.department}{o.postalCode && ` · ${o.postalCode}`}</p>
            {o.notes && <p className="mt-2 text-sm italic text-mute">“{o.notes}”</p>}
            {o.trackingNumber && <p className="mt-2 text-sm">Guía: <span className="font-mono">{o.trackingNumber}</span> {o.carrier && `(${o.carrier})`}</p>}
          </Panel>
          <Panel title="Pago">
            <dl className="space-y-1.5 text-sm">
              <Row k="Método" v={PAYMENT_METHOD[o.paymentMethod]} />
              <Row k="Estado" v={PAYMENT_STATUS[o.paymentStatus]} />
              <Row k="Referencia" v={<span className="font-mono text-xs">{o.paymentReference}</span>} />
              {o.providerTransactionId && <Row k="Transacción" v={<span className="font-mono text-xs">{o.providerTransactionId}</span>} />}
              {o.status === "PENDING_PAYMENT" && o.paymentExpiresAt && <Row k="Reserva vence" v={formatDateTime(o.paymentExpiresAt)} />}
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-4"><dt className="text-mute">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>;
}
