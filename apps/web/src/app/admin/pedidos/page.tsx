"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AdminTitle, ErrorBox, Loading, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, Pager, SearchInput, Table, useAdminData, useDebounced } from "@/components/admin/ui";
import { StatusBadge } from "@/components/order/OrderView";
import { cx, formatCop, formatDateTime } from "@/lib/format";
import type { OrderStatus, Paged } from "@/lib/types";

type Row = {
  id: string; number: string; createdAt: string; firstName: string; lastName: string; email: string; city: string; total: number;
  status: OrderStatus; statusLabel: string; paymentMethod: string; paymentStatus: string; _count: { items: number };
};

export default function OrdersPage() {
  return <Suspense><Orders /></Suspense>;
}

function Orders() {
  const sp = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(sp.get("estado") ?? "");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const params = new URLSearchParams({ page: String(page), ...(dq ? { q: dq } : {}), ...(status ? { status } : {}) });
  const { data, error } = useAdminData<Paged<Row>>(`/admin/orders?${params}`);

  return (
    <>
      <AdminTitle title="Pedidos" subtitle={data ? `${data.total} pedidos` : undefined} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Número, correo, apellido o teléfono" />
        <div className="flex flex-wrap gap-1.5">
          {[["", "Todos"], ...Object.entries(ORDER_STATUS)].map(([v, l]) => (
            <button key={v} onClick={() => { setStatus(v); setPage(1); }} className={cx("chip", status === v && "chip-on")}>{l}</button>
          ))}
        </div>
      </div>
      <ErrorBox message={error} />
      {!data ? <Loading /> : (
        <>
          <Table head={["Pedido", "Cliente", "Total", "Pago", "Estado"]} empty={data.items.length === 0}>
            {data.items.map((o) => (
              <tr key={o.id} className="hover:bg-bone/40">
                <td className="px-4 py-3">
                  <Link href={`/admin/pedidos/${o.id}`} className="font-mono font-semibold hover:underline">{o.number}</Link>
                  <p className="text-xs text-mute">{formatDateTime(o.createdAt)}</p>
                </td>
                <td className="px-4 py-3">
                  {o.firstName} {o.lastName}
                  <p className="text-xs text-mute">{o.email} · {o.city}</p>
                </td>
                <td className="px-4 py-3 tabular-nums">{formatCop(o.total)}<p className="text-xs text-mute">{o._count.items} artículos</p></td>
                <td className="px-4 py-3 text-xs">{PAYMENT_METHOD[o.paymentMethod]}<p className={cx(o.paymentStatus === "APPROVED" ? "text-ok" : "text-mute")}>{PAYMENT_STATUS[o.paymentStatus]}</p></td>
                <td className="px-4 py-3"><StatusBadge status={o.status} label={o.statusLabel} /></td>
              </tr>
            ))}
          </Table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}
