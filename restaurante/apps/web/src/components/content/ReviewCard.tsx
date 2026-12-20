import type { Locale } from "@/i18n/config";
import { fill, type Dictionary } from "@/i18n/dictionaries";
import { formatDate, type Review } from "@/lib/content";
import { cx } from "@/lib/format";
import { Stars } from "./Stars";

/** Tarjeta de reseña: estrellas, texto, autor, fecha y la respuesta del restaurante si la hay. */
export function ReviewCard({ review, lang, t, restaurant, className }: { review: Review; lang: Locale; t: Dictionary; restaurant: string; className?: string }) {
  const otherLang = review.locale !== lang;
  return (
    <figure className={cx("card flex h-full flex-col p-6", className)}>
      <Stars value={review.rating} label={fill(t.reviews.ratingLabel, { n: String(review.rating) })} />
      {review.title && <p className="mt-4 font-semibold">{review.title}</p>}
      <blockquote className={cx("leading-relaxed text-fg/90", review.title ? "mt-1.5" : "mt-4")} lang={otherLang ? review.locale : undefined}>
        <p>«{review.body}»</p>
      </blockquote>
      <figcaption className="mt-auto pt-5 text-sm">
        <span className="font-semibold">{review.authorName}</span>
        <span className="text-muted"> · {formatDate(review.createdAt, lang, { month: "short", year: "numeric" })}</span>
        {review.source === "GOOGLE" && <span className="text-muted"> · {t.reviews.fromGoogle}</span>}
      </figcaption>
      {review.reply && (
        <div className="mt-4 rounded-btn border-l-2 border-primary bg-surface-2/70 px-4 py-3 text-sm">
          <p className="font-semibold">{fill(t.reviews.reply, { name: restaurant })}</p>
          <p className="mt-1 leading-relaxed text-muted">{review.reply}</p>
        </div>
      )}
    </figure>
  );
}
