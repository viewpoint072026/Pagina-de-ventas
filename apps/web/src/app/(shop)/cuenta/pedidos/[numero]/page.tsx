"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { OrderView, StatusBadge } from "@/components/order/OrderView";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Order } from "@/lib/types";

export default function OrderDetailPage() {
  const { numero } = useParams<{ numero: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Order>(`/me/orders/${encodeURIComponent(numero)}`).then(setOrder).catch((e) => setError(errorMessage(e)));
  }, [numero]);
  if (error) return <p className="text-sm text-sale">{error}</p>;
  if (!order) return <div className="skeleton h-96" />;
  return (
    <div>
      <Link href="/cuenta/pedidos" className="text-xs underline underline-offset-4">← Mis pedidos</Link>
      <div className="mb-8 mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Pedido {order.number}</h2>
          <p className="text-xs text-mute">Realizado el {formatDateTime(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} label={order.statusLabel} />
      </div>
      <OrderView order={order} />
      <p className="mt-10 text-sm text-mute">
        ¿Necesitas ayuda con este pedido? <Link href={`/contacto?pedido=${order.number}`} className="underline">Escríbenos</Link> o revisa la <Link href="/ayuda/cambios-y-devoluciones" className="underline">política de cambios</Link>.
      </p>
    </div>
  );
}
