"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AdminTitle, ErrorBox, LinkButton, Loading, Pager, SearchInput, Table, useAdminData, useDebounced } from "@/components/admin/ui";
import { cx, formatCop } from "@/lib/format";
import type { Paged } from "@/lib/types";

type Row = {
  id: string; name: string; slug: string; status: "ACTIVE" | "DRAFT" | "ARCHIVED"; price: number; compareAtPrice: number | null; isDemo: boolean;
  image: string | null; stock: number; variantCount: number; category: { name: string }; brand: { name: string };
};

const PRODUCT_STATUS = { ACTIVE: "Publicado", DRAFT: "Borrador", ARCHIVED: "Archivado" } as const;
const FILTERS = [["", "Todos"], ["ACTIVE", "Publicados"], ["DRAFT", "Borradores"], ["ARCHIVED", "Archivados"]] as const;

export default function AdminProducts() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const params = new URLSearchParams({ page: String(page), ...(dq ? { q: dq } : {}), ...(status ? { status } : {}) });
  const { data, error } = useAdminData<Paged<Row>>(`/admin/products?${params}`);

  return (
    <>
      <AdminTitle title="Productos" subtitle={data ? `${data.total} productos` : undefined} actions={<LinkButton href="/admin/productos/nuevo" primary>Nuevo producto</LinkButton>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Buscar por nombre o SKU" />
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map(([v, l]) => (
            <button key={v} onClick={() => { setStatus(v); setPage(1); }} className={cx("chip", status === v && "chip-on")}>{l}</button>
          ))}
        </div>
      </div>
      <ErrorBox message={error} />
      {!data ? <Loading /> : (
        <>
          <Table head={["Producto", "Categoría", "Precio", "Stock", "Estado"]} empty={data.items.length === 0}>
            {data.items.map((p) => (
              <tr key={p.id} className="hover:bg-bone/40">
                <td className="px-4 py-3">
                  <Link href={`/admin/productos/${p.id}`} className="flex items-center gap-3">
                    <span className="relative h-14 w-11 shrink-0 overflow-hidden bg-bone">
                      {p.image && <Image src={p.image} alt="" fill sizes="44px" className="object-cover" />}
                    </span>
                    <span>
                      <span className="block font-medium hover:underline">{p.name}</span>
                      <span className="text-xs text-mute">{p.brand.name}{p.isDemo && <span className="badge ml-2 bg-bone">Demo</span>}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3 text-mute">{p.category.name}</td>
                <td className="px-4 py-3 tabular-nums">
                  {formatCop(p.price)}
                  {p.compareAtPrice && <span className="block text-xs text-mute line-through">{formatCop(p.compareAtPrice)}</span>}
                </td>
                <td className={cx("px-4 py-3 tabular-nums", p.stock === 0 && "text-sale")}>{p.stock} <span className="text-xs text-mute">· {p.variantCount} var.</span></td>
                <td className="px-4 py-3">
                  <span className={cx("badge", p.status === "ACTIVE" ? "bg-ink text-paper" : "bg-bone text-mute")}>{PRODUCT_STATUS[p.status]}</span>
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}
