"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AdminTitle, ErrorBox, Loading, Pager, SearchInput, Table, useAdminData, useDebounced } from "@/components/admin/ui";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import type { Paged } from "@/lib/types";

type Row = { id: string; sku: string; size: string; color: string; colorHex: string; stock: number; product: { id: string; name: string; slug: string; isDemo: boolean; image: string | null } };

export default function InventoryPage() {
  return <Suspense><Inventory /></Suspense>;
}

function Inventory() {
  const sp = useSearchParams();
  const [q, setQ] = useState("");
  const [low, setLow] = useState(sp.get("bajo") === "1");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const params = new URLSearchParams({ page: String(page), ...(dq ? { q: dq } : {}), ...(low ? { low: "true" } : {}) });
  const { data, error, setData } = useAdminData<Paged<Row>>(`/admin/inventory?${params}`);

  return (
    <>
      <AdminTitle title="Inventario" subtitle="Stock por talla y color. Los pedidos reservan unidades al crearse y las devuelven si se cancelan o vence el pago." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Buscar producto" />
        <button onClick={() => { setLow(!low); setPage(1); }} className={cx("chip", low && "chip-on")}>Solo stock bajo (≤ 3)</button>
      </div>
      <ErrorBox message={error} />
      {!data ? <Loading /> : (
        <>
          <Table head={["Producto", "Variante", "SKU", "Stock", "Ajustar"]} empty={data.items.length === 0}>
            {data.items.map((v) => (
              <StockRow key={v.id} row={v} onSaved={(stock) => setData({ ...data, items: data.items.map((x) => (x.id === v.id ? { ...x, stock } : x)) })} />
            ))}
          </Table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}

function StockRow({ row: v, onSaved }: { row: Row; onSaved: (n: number) => void }) {
  const { notify } = useToast();
  const [value, setValue] = useState(String(v.stock));
  const [busy, setBusy] = useState(false);
  const save = async (body: { stock?: number; delta?: number }) => {
    setBusy(true);
    try {
      const r = await api<{ stock: number }>(`/admin/inventory/${v.id}`, { method: "PATCH", json: body });
      setValue(String(r.stock));
      onSaved(r.stock);
      notify(`Stock actualizado: ${r.stock} u.`, { tone: "success" });
    } catch (e) {
      notify(errorMessage(e), { tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <tr>
      <td className="px-4 py-2.5">
        <Link href={`/admin/productos/${v.product.id}`} className="flex items-center gap-3 hover:underline">
          <span className="relative h-11 w-9 shrink-0 overflow-hidden bg-bone">{v.product.image && <Image src={v.product.image} alt="" fill sizes="36px" className="object-cover" />}</span>
          {v.product.name}
        </Link>
      </td>
      <td className="px-4 py-2.5">
        <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 border border-line" style={{ background: v.colorHex }} /> {v.color} · {v.size}</span>
      </td>
      <td className="px-4 py-2.5 font-mono text-[11px] text-mute">{v.sku}</td>
      <td className={cx("px-4 py-2.5 font-semibold tabular-nums", v.stock === 0 ? "text-sale" : v.stock <= 3 && "text-gold")}>{v.stock === 0 ? "Agotado" : v.stock}</td>
      <td className="px-4 py-2.5">
        <form onSubmit={(e) => { e.preventDefault(); save({ stock: Number(value) }); }} className="flex items-center gap-1.5">
          <button type="button" disabled={busy || v.stock === 0} onClick={() => save({ delta: -1 })} className="chip h-8 w-8 justify-center px-0" aria-label="Restar una unidad">−</button>
          <input type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} className="field h-8 w-20 text-xs" aria-label="Nuevo stock" />
          <button type="button" disabled={busy} onClick={() => save({ delta: 1 })} className="chip h-8 w-8 justify-center px-0" aria-label="Sumar una unidad">+</button>
          <button disabled={busy || value === String(v.stock)} className="btn-primary btn-sm h-8 px-3 disabled:opacity-40">Guardar</button>
        </form>
      </td>
    </tr>
  );
}
