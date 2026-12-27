"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminTitle, ErrorBox, Loading, Pager, useAdminData } from "@/components/admin/ui";
import { Stars } from "@/components/product/Rating";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDate } from "@/lib/format";
import type { Paged } from "@/lib/types";

type R = { id: string; authorName: string; rating: number; title: string; body: string; verifiedPurchase: boolean; hidden: boolean; createdAt: string; product: { name: string; slug: string } };

export default function ReviewsPage() {
  const [page, setPage] = useState(1);
  const { data, error, setData } = useAdminData<Paged<R>>(`/admin/reviews?page=${page}`);
  const { notify } = useToast();

  const toggle = async (r: R) => {
    try {
      await api(`/admin/reviews/${r.id}`, { method: "PATCH", json: { hidden: !r.hidden } });
      if (data) setData({ ...data, items: data.items.map((x) => (x.id === r.id ? { ...x, hidden: !r.hidden } : x)) });
      notify(r.hidden ? "Reseña visible de nuevo" : "Reseña oculta");
    } catch (e) {
      notify(errorMessage(e), { tone: "error" });
    }
  };

  return (
    <>
      <AdminTitle title="Reseñas" subtitle="Oculta las reseñas ofensivas o con datos personales. La valoración del producto se recalcula." />
      <ErrorBox message={error} />
      {!data ? <Loading /> : (
        <>
          <ul className="space-y-3">
            {data.items.map((r) => (
              <li key={r.id} className={cx("border border-line bg-white p-5", r.hidden && "opacity-60")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Stars value={r.rating} />
                    <p className="mt-1 font-medium">{r.title}</p>
                  </div>
                  <button onClick={() => toggle(r)} className={cx("chip", r.hidden && "chip-on")}>{r.hidden ? "Mostrar" : "Ocultar"}</button>
                </div>
                <p className="mt-2 text-sm text-ink/80">{r.body}</p>
                <p className="mt-3 text-xs text-mute">
                  {r.authorName}{r.verifiedPurchase && " · Compra verificada"} · {formatDate(r.createdAt)} · <Link href={`/producto/${r.product.slug}`} className="underline">{r.product.name}</Link>
                  {r.hidden && " · Oculta"}
                </p>
              </li>
            ))}
            {data.items.length === 0 && <li className="py-12 text-center text-sm text-mute">Aún no hay reseñas.</li>}
          </ul>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}
