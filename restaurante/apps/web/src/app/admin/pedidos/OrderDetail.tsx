"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, ErrorBox, Loading, useAdminData } from "@/components/admin/ui";
import { CloseIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatCop, formatDay } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { addressOf, canCancel, nextStep, ORDER_STATUS, paymentLabel, previousStep, toCollect, waLink, type AdminOrder } from "./shared";

const stamp = (iso: string) => formatDay(iso, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

/** Todo el pedido en una ventana: platos, entrega, pago, historial y acciones. */
export function OrderDetail({ id, onClose, onChange }: { id: string; onClose: () => void; onChange: (msg: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { data: o, error, setData } = useAdminData<AdminOrder>(`/admin/orders/${id}`);
  const [cancelling, setCancelling] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const setStatus = async (status: OrderStatus, why?: string) => {
    setBusy(true);
    setErr(null);
    try {
      const next = await api<AdminOrder>(`/admin/orders/${id}/status`, { method: "PATCH", json: { status, ...(why && { reason: why }) } });
      setData(next);
      setCancelling(false);
      setRefunding(false);
      onChange(`${next.number}: ${ORDER_STATUS[next.status].label.toLowerCase()}`);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const next = o && nextStep(o);
  const back = o && previousStep(o);
  const online = o && o.paymentStatus === "APPROVED";

  return (
    <dialog
      ref={ref}
      aria-label={o ? `Pedido ${o.number}` : "Pedido"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-lg overflow-y-auto bg-bg p-0 text-fg shadow-2xl backdrop:bg-carbon/50"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="h-display text-2xl">{o?.number ?? "Pedido"}</h2>
            {o && <p className="mt-1 text-sm text-muted">{o.location.name} · creado {stamp(o.createdAt)}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="btn-ghost btn-sm px-2"><CloseIcon className="h-5 w-5" /></button>
        </div>
        <div className="mt-4"><ErrorBox message={error ?? err} /></div>
        {!o ? !error && <Loading /> : (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
              <Badge>{o.type === "DELIVERY" ? "Domicilio" : "Para recoger"}</Badge>
              {o.isDemo && <Badge>Demostración</Badge>}
            </div>
            {o.cancelReason && <p className="rounded-card bg-surface-2 px-4 py-3">Motivo: {o.cancelReason}</p>}

            <div className="flex flex-wrap gap-2">
              {next && <button disabled={busy} className="btn-primary btn-sm" onClick={() => void setStatus(next.to)}>{next.label}</button>}
              {back && <button disabled={busy} className="btn-outline btn-sm" onClick={() => void setStatus(back)}>Volver a «{ORDER_STATUS[back].label}»</button>}
              {o.status === "CANCELLED" && online && <button disabled={busy} className="btn-primary btn-sm" onClick={() => void setStatus("RECEIVED")}>Reactivar y preparar</button>}
              {canCancel(o) && !cancelling && <button className="btn-ghost btn-sm text-danger" onClick={() => setCancelling(true)}>Cancelar pedido</button>}
              {online && !refunding && <button className="btn-ghost btn-sm" onClick={() => setRefunding(true)}>Registrar reembolso</button>}
            </div>
            {cancelling && (
              <form
                className="space-y-3 rounded-card border border-line bg-surface-2/50 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void setStatus("CANCELLED", reason.trim());
                }}
              >
                <label className="block"><span className="label">Motivo (el cliente lo recibe por correo)</span><input required minLength={3} maxLength={200} className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Se agotó un ingrediente" /></label>
                {online && o.paymentMethod && <p className="text-[13px] text-muted">Este pedido ya se pagó. Después de cancelarlo, devuelve el dinero y registra el reembolso.</p>}
                <div className="flex gap-2">
                  <button disabled={busy} className="btn btn-sm bg-danger text-white">Cancelar pedido</button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setCancelling(false)}>Volver</button>
                </div>
              </form>
            )}
            {refunding && (
              <div className="space-y-3 rounded-card border border-line bg-surface-2/50 p-4">
                <p>Esto solo deja el registro. Primero devuelve el dinero{o.paymentMethod && o.paymentMethod !== "COD" ? ` desde el panel de la pasarela (referencia ${o.paymentReference}${o.providerTransactionId ? `, transacción ${o.providerTransactionId}` : ""})` : " al cliente"}.</p>
                <div className="flex gap-2">
                  <button disabled={busy} className="btn btn-sm bg-danger text-white" onClick={() => void setStatus("REFUNDED")}>Ya devolví el dinero</button>
                  <button className="btn-ghost btn-sm" onClick={() => setRefunding(false)}>Volver</button>
                </div>
              </div>
            )}

            <Block title={o.type === "DELIVERY" ? "Entrega" : "Recogida"}>
              <p className="font-semibold">{o.name}</p>
              {o.type === "DELIVERY" && <p className="mt-1">{addressOf(o)}{o.deliveryZone ? ` (${o.deliveryZone.name})` : ""}</p>}
              <p className="mt-1">{o.scheduledFor ? `Programado para ${stamp(o.scheduledFor)}` : o.estimatedAt ? `Lo antes posible, prometido ${stamp(o.estimatedAt)}` : "Lo antes posible"}</p>
              {o.notes && <p className="mt-2 rounded-card bg-oro/15 px-3 py-2">{o.notes}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`tel:${o.phone}`} className="btn-outline btn-sm"><PhoneIcon className="h-4 w-4" /> {o.phone}</a>
                <a href={waLink(o.phone, `Hola ${o.name.split(" ")[0]}, te escribimos por tu pedido ${o.number}.`)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
              </div>
              <p className="mt-2 text-muted">{o.email}</p>
            </Block>

            <Block title="Platos">
              <ul className="divide-y divide-line">
                {o.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3 py-2">
                    <span>
                      <span className="font-semibold">{i.quantity} × {i.name}</span>
                      {i.modifiers.length > 0 && <span className="block text-muted">{i.modifiers.map((m) => m.option).join(" · ")}</span>}
                      {i.notes && <span className="block font-medium text-primary">{i.notes}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">{formatCop(i.total)}</span>
                  </li>
                ))}
              </ul>
            </Block>

            <Block title="Pago">
              <dl className="space-y-1.5">
                <Row k="Subtotal" v={formatCop(o.subtotal)} />
                {o.type === "DELIVERY" && <Row k="Domicilio" v={formatCop(o.deliveryFee)} />}
                {o.discount > 0 && <Row k={`Descuento (${o.couponCode})`} v={`− ${formatCop(o.discount)}`} />}
                {o.tip > 0 && <Row k="Propina" v={formatCop(o.tip)} />}
                <Row k="Total" v={formatCop(o.total)} strong />
                {o.giftCardAmount > 0 && <Row k="Con tarjeta de regalo" v={`− ${formatCop(o.giftCardAmount)}`} />}
                {toCollect(o) > 0 && <Row k="Por cobrar" v={formatCop(toCollect(o))} strong />}
              </dl>
              <p className="mt-2 text-muted">{paymentLabel(o)} · ref. {o.paymentReference}</p>
            </Block>

            <Block title="Historial">
              <ul className="space-y-1.5">
                {o.events?.map((e) => (
                  <li key={e.id} className="flex gap-3"><span className="w-24 shrink-0 text-muted tabular-nums">{stamp(e.createdAt)}</span><span>{e.message ?? (e.status ? ORDER_STATUS[e.status].label : e.type)}</span></li>
                ))}
              </ul>
            </Block>
          </div>
        )}
      </div>
    </dialog>
  );
}

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t border-line pt-4"><h3 className="mb-2 text-[13px] font-semibold text-muted">{title}</h3>{children}</section>
);
const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => (
  <div className={strong ? "flex justify-between gap-3 font-semibold" : "flex justify-between gap-3"}><dt className={strong ? "" : "text-muted"}>{k}</dt><dd className="tabular-nums">{v}</dd></div>
);
