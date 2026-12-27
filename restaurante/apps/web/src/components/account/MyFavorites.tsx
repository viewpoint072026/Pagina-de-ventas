"use client";

import Link from "next/link";
import { DishCard } from "@/components/menu/DishCard";
import { useSite } from "@/components/SiteProvider";
import { useI18n } from "@/i18n/I18nProvider";
import type { MenuDish } from "@/lib/menu";
import { Empty, Loading, SectionTitle, useAccountData } from "./AccountShell";
import { useFavorites } from "./FavoritesProvider";

export function MyFavorites() {
  const { t, lang, href } = useI18n();
  const a = t.account.favorites;
  const { site } = useSite();
  const { has } = useFavorites();
  const { data, error, load } = useAccountData<MenuDish[]>(`/me/favorites?lang=${lang}`);
  const canOrder = site.modules.delivery || site.modules.pickup;
  return (
    <>
      <SectionTitle>{t.account.nav.favorites}</SectionTitle>
      {!data ? <Loading error={error} retry={load} /> : data.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {/* Al quitar uno se queda en la página (con el marcador vacío) por si fue sin querer. */}
          {data.map((d) => (
            <li key={d.slug} className="flex flex-col gap-2">
              <div className={has(d.slug) ? "flex flex-1" : "flex flex-1 opacity-60"}><DishCard dish={d} variant="photo" /></div>
              {canOrder && !d.soldOut && <Link href={`${href("/pedidos")}?plato=${d.slug}`} className="btn-outline btn-sm" aria-label={`${a.order}: ${d.name}`}>{a.order}</Link>}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title={a.empty} text={a.emptyText}><Link href={href("/menu")} className="btn-primary">{t.actions.viewMenu}</Link></Empty>
      )}
    </>
  );
}
