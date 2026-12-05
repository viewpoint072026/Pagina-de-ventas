"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paged, Review } from "@/lib/types";
import { useAuth } from "../store/auth";
import { useToast } from "../store/toast";
import { StarIcon } from "../icons";
import { Stars } from "./Rating";

export function Reviews({ slug, ratingAvg, ratingCount, distribution }: { slug: string; ratingAvg: number; ratingCount: number; distribution: { rating: number; count: number }[] }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<Paged<Review> | null>(null);
  const [writing, setWriting] = useState(false);
  const [form, setForm] = useState({ rating: 0, title: "", body: "" });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const load = (page = 1) =>
    api<Paged<Review>>(`/catalog/products/${slug}/reviews?pagina=${page}`)
      .then((r) => setData((d) => (page > 1 && d ? { ...r, items: [...d.items, ...r.items] } : r)))
      .catch(() => {});
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.rating) return setError("Elige una calificación de 1 a 5 estrellas");
    if (form.title.trim().length < 3) return setError("Escribe un título");
    if (form.body.trim().length < 10) return setError("Cuéntanos un poco más (mínimo 10 caracteres)");
    setSending(true);
    try {
      await api(`/catalog/products/${slug}/reviews`, { method: "POST", json: form });
      setWriting(false);
      setForm({ rating: 0, title: "", body: "" });
      notify("¡Gracias! Tu reseña ya está publicada.", { tone: "success" });
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="resenas" className="container-x mt-20 scroll-mt-28 lg:mt-28">
      <div className="grid gap-12 lg:grid-cols-[320px_1fr]">
        <div>
          <p className="eyebrow mb-2">Opiniones</p>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Calificaciones y reseñas</h2>
          <div className="mt-6 flex items-end gap-3">
            <span className="text-5xl font-light tabular-nums">{ratingCount ? ratingAvg.toFixed(1) : "—"}</span>
            <div className="pb-2">
              <Stars value={ratingAvg} className="h-4 w-4" />
              <p className="mt-1 text-xs text-mute">{ratingCount} {ratingCount === 1 ? "reseña" : "reseñas"}</p>
            </div>
          </div>
          <div className="mt-6 space-y-2">
            {distribution.map((d) => (
              <div key={d.rating} className="flex items-center gap-3 text-xs">
                <span className="w-3 tabular-nums">{d.rating}</span>
                <div className="h-1 flex-1 bg-line">
                  <div className="h-full bg-ink" style={{ width: `${ratingCount ? (d.count / ratingCount) * 100 : 0}%` }} />
                </div>
                <span className="w-5 text-right text-mute tabular-nums">{d.count}</span>
              </div>
            ))}
          </div>
          {user ? (
            <button onClick={() => setWriting(!writing)} className="btn-outline mt-8 w-full">
              {writing ? "Cancelar" : "Escribir una reseña"}
            </button>
          ) : (
            <Link href={`/ingresar?next=/producto/${slug}%23resenas`} className="btn-outline mt-8 w-full">
              Inicia sesión para opinar
            </Link>
          )}
        </div>

        <div>
          {writing && (
            <form onSubmit={submit} className="mb-10 space-y-4 border border-line bg-white p-6 animate-fade-up" noValidate>
              <div>
                <p className="label">Tu calificación</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} onClick={() => setForm({ ...form, rating: n })} aria-label={`${n} estrellas`} aria-pressed={form.rating === n}>
                      <StarIcon className="h-7 w-7" filled={n <= form.rating} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label" htmlFor="rv-title">Título</label>
                <input id="rv-title" className="field" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="rv-body">Tu reseña</label>
                <textarea id="rv-body" className="field-area" maxLength={1500} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="¿Qué tal la talla, el material y el color?" />
              </div>
              {error && <p className="error-text">{error}</p>}
              <button disabled={sending} className="btn-primary">
                {sending ? "Publicando…" : "Publicar reseña"}
              </button>
            </form>
          )}
          {!data ? (
            <div className="space-y-4">
              {[0, 1].map((i) => (
                <div key={i} className="skeleton h-28" />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <p className="border border-dashed border-line px-6 py-14 text-center text-sm text-mute">Todavía no hay reseñas. ¡Sé la primera persona en opinar!</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {data.items.map((r) => (
                <li key={r.id} className="py-7">
                  <div className="flex items-center justify-between gap-4">
                    <Stars value={r.rating} />
                    <span className="text-xs text-mute">{formatDate(r.createdAt)}</span>
                  </div>
                  <p className="mt-3 font-semibold">{r.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink/80">{r.body}</p>
                  <p className="mt-3 text-xs text-mute">
                    {r.authorName}
                    {r.verifiedPurchase && <span className="ml-2 font-semibold text-ok">· Compra verificada</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {data && data.page < data.pages && (
            <button onClick={() => load(data.page + 1)} className="btn-outline mt-6">
              Ver más reseñas
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
