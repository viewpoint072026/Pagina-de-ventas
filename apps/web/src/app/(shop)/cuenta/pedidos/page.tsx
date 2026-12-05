"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/order/OrderView";
import { api, errorMessage } from "@/lib/api";
import { formatCop, formatDate } from "@/lib/format";
import type { Order } from "@/lib/types";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Order[]>("/me/orders").then(setOrders).catch((e) => setError(errorMessage(e)));
  }, []);
  if (error) return <p className="text-sm text-sale">{error}</p>;
  if (!orders) return <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28" />)}</div>;
  if (!orders.length)
    return (
      <div className="border border-dashed border-line py-20 text-center">
        <p className="font-medium">Aún no tienes pedidos</p>
        <Link href="/tienda" className="btn-primary mt-6">Empezar a comprar</Link>
      </div>
    );
  return (
    <ul className="space-y-4">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/cuenta/pedidos/${o.number}`} className="flex flex-col gap-4 border border-line bg-white p-5 transition-colors hover:border-ink sm:flex-row sm:items-center">
            <div className="flex -space-x-3">
              {o.items.slice(0, 3).map((i) => (
                <div key={i.id} className="relative h-16 w-14 overflow-hidden border-2 border-white bg-bone">
                  {i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-cover" />}
                </div>
              ))}
            </div>
            <div className="flex-1 text-sm">
              <p className="font-semibold">{o.number}</p>
              <p className="text-xs text-mute">
                {formatDate(o.createdAt)} · {o.items.reduce((n, i) => n + i.quantity, 0)} productos · {o.paymentLabel}
              </p>
            </div>
            <StatusBadge status={o.status} label={o.statusLabel} />
            <p className="w-32 text-right font-semibold tabular-nums">{formatCop(o.total)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
