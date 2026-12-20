"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { OrderView, StatusBadge } from "@/components/order/OrderView";
import { CheckIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Order, PaymentAction } from "@/lib/types";

function Result() {
  const sp = useSearchParams();
  const number = sp.get("pedido") ?? "";
  // Wompi añade ?id=, Mercado Pago ?payment_id=, PayU ?transactionId=
  const txId = sp.get("id") ?? sp.get("payment_id") ?? sp.get("transactionId") ?? undefined;
  const [token, setToken] = useState(sp.get("token") ?? "");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const tries = useRef(0);

  useEffect(() => {
    if (!token && number) setToken(sessionStorage.getItem(`order:${number}`) ?? "");
  }, [number, token]);

  const sync = useCallback(async () => {
    if (!number || !token) return;
    try {
      const o = await api<Order>(`/orders/${encodeURIComponent(number)}/sync`, { method: "POST", json: { token, transactionId: txId } });
      setOrder(o);
      return o;
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [number, token, txId]);

  // Espera la confirmación de la pasarela (webhook) unos segundos.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const o = await sync();
      tries.current++;
      if (o && o.status === "PENDING_PAYMENT" && o.paymentMethod !== "COD" && tries.current < 15) timer = setTimeout(tick, 4000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [sync]);

  const retry = async () => {
    setRetrying(true);
    try {
      const action = await api<PaymentAction>(`/orders/${encodeURIComponent(number)}/retry-payment`, { method: "POST", json: { token } });
      if (action.type === "redirect") window.location.assign(action.url);
      else if (action.type === "form") {
        const f = document.createElement("form");
        f.method = "POST";
        f.action = action.url;
        Object.entries(action.fields).forEach(([k, v]) => {
          const i = document.createElement("input");
          i.type = "hidden";
          i.name = k;
          i.value = v;
          f.appendChild(i);
        });
        document.body.appendChild(f);
        f.submit();
      }
    } catch (e) {
      setError(errorMessage(e));
      setRetrying(false);
    }
  };

  if (!number || (!token && !order)) {
    return (
      <div className="container-x py-28 text-center">
        <h1 className="text-2xl font-semibold">No encontramos el pedido</h1>
        <p className="mt-3 text-sm text-mute">Revisa el enlace de tu correo de confirmación o entra a tu cuenta.</p>
        <Link href="/cuenta/pedidos" className="btn-primary mt-8">Mis pedidos</Link>
      </div>
    );
  }
  if (!order) {
    return (
      <div className="container-x py-28 text-center">
        {error ? <p className="text-sale">{error}</p> : <p className="text-sm text-mute">Consultando tu pedido…</p>}
      </div>
    );
  }

  const paid = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED";
  const cod = order.paymentMethod === "COD";
  const failed = order.status === "PENDING_PAYMENT" && ["DECLINED", "VOIDED", "ERROR"].includes(order.paymentStatus);
  const waiting = order.status === "PENDING_PAYMENT" && !cod && !failed;

  return (
    <div className="container-x pt-12">
      <div className="mx-auto max-w-3xl text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${paid || cod ? "bg-ink text-paper" : failed ? "bg-sale text-white" : "bg-bone"}`}>
          {paid || cod ? <CheckIcon className="h-8 w-8" /> : failed ? <span className="text-2xl">!</span> : <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink border-t-transparent" />}
        </div>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
          {order.status === "CANCELLED" ? "Pedido cancelado" : paid ? "¡Gracias por tu compra!" : cod ? "¡Pedido recibido!" : failed ? "El pago no se completó" : "Estamos confirmando tu pago"}
        </h1>
        <p className="mt-3 text-sm text-mute">
          {paid && `Tu pago fue aprobado. Te enviamos la confirmación a ${order.email}.`}
          {cod && !paid && order.status !== "CANCELLED" && `Pagarás en efectivo o con datáfono al recibir tu pedido. Te escribiremos a ${order.email} cuando despachemos.`}
          {waiting && "La pasarela todavía no confirma la transacción. Esta página se actualiza sola; también te avisaremos por correo."}
          {failed && "La pasarela rechazó o anuló el pago. Puedes intentarlo de nuevo, con otro medio, mientras el pedido siga reservado."}
          {order.status === "CANCELLED" && "El tiempo para pagar venció o el pedido se canceló, y liberamos los productos."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
          <span>Pedido <strong>{order.number}</strong></span>
          <StatusBadge status={order.status} label={order.statusLabel} />
        </div>
        {(failed || waiting) && order.paymentExpiresAt && (
          <div className="mt-6 flex flex-col items-center gap-2">
            <button onClick={retry} disabled={retrying} className="btn-primary">
              {retrying ? "Abriendo pasarela…" : "Intentar el pago de nuevo"}
            </button>
            <p className="text-xs text-mute">Reservado hasta {formatDateTime(order.paymentExpiresAt)}</p>
          </div>
        )}
        {error && <p className="error-text mt-3">{error}</p>}
      </div>
      <div className="mt-14">
        <OrderView order={order} />
      </div>
      <div className="mt-12 flex justify-center gap-3">
        <Link href="/tienda" className="btn-outline">Seguir comprando</Link>
        <Link href="/cuenta/pedidos" className="btn-primary">Mis pedidos</Link>
      </div>
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense>
      <Result />
    </Suspense>
  );
}
