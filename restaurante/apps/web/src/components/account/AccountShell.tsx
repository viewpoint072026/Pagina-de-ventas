"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FormError } from "@/components/events/ui";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { parsePublicPath } from "@/i18n/routes";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";

const SECTIONS = [
  { key: "overview", path: "/cuenta" },
  { key: "reservations", path: "/cuenta/mis-reservas" },
  { key: "orders", path: "/cuenta/mis-pedidos" },
  { key: "addresses", path: "/cuenta/direcciones" },
  { key: "favorites", path: "/cuenta/favoritos" },
  { key: "profile", path: "/cuenta/mis-datos" },
] as const;

/** Marco de la cuenta: exige sesión (si no hay, lleva a ingresar y vuelve) y muestra las secciones. */
export function AccountShell({ children }: { children: React.ReactNode }) {
  const { t, href } = useI18n();
  const a = t.account;
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const current = parsePublicPath(pathname).internalPath;
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!loading && !user && !leaving) router.replace(`${href("/ingresar")}?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, leaving, router, href, pathname]);

  // En el celular las secciones se deslizan: la actual siempre queda a la vista.
  const nav = useRef<HTMLElement>(null);
  const signedIn = Boolean(user);
  useEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollTo({ left: on.offsetLeft - el.offsetLeft - (el.clientWidth - on.clientWidth) / 2 });
  }, [current, signedIn]);

  if (!user) return <div className="container-x py-12 lg:py-16" aria-busy="true"><span className="sr-only">{a.loading}</span><div className="skeleton h-12 max-w-sm" /><div className="skeleton mt-8 h-80" /></div>;

  return (
    <div className="container-x py-10 lg:py-16">
      <p className="eyebrow">{a.title}</p>
      <p className="h-display mt-2 text-3xl sm:text-4xl">{fill(a.hello, { name: user.firstName })}</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
        <nav ref={nav} aria-label={a.navLabel} className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:flex-col lg:self-start lg:overflow-visible lg:border-0 lg:pb-0">
          {SECTIONS.map((s) => {
            const on = current === s.path;
            return (
              <Link key={s.key} href={href(s.path)} aria-current={on ? "page" : undefined} className={cx("shrink-0 rounded-btn px-4 py-2.5 text-sm font-semibold whitespace-nowrap", on ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg")}>
                {a.nav[s.key]}
              </Link>
            );
          })}
          <button
            type="button"
            className="shrink-0 rounded-btn px-4 py-2.5 text-left text-sm font-semibold whitespace-nowrap text-muted hover:bg-surface-2 hover:text-fg lg:mt-3"
            onClick={async () => {
              setLeaving(true);
              await logout();
              router.replace(href("/"));
            }}
          >
            {a.signOut}
          </button>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

/** Carga un dato de la cuenta; `set` permite actualizarlo sin volver a pedirlo. */
export function useAccountData<T>(path: string) {
  const [data, set] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      set(await api<T>(path));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [path]);
  useEffect(() => {
    void load();
  }, [load]);
  return { data, set, error, load };
}

/** Mientras carga o si falló. */
export function Loading({ error, retry }: { error: string | null; retry: () => void }) {
  const { t } = useI18n();
  if (!error) return <div className="space-y-4" aria-busy="true"><span className="sr-only">{t.account.loading}</span><div className="skeleton h-40" /><div className="skeleton h-40" /></div>;
  return <div className="space-y-4"><FormError message={error} /><button type="button" className="btn-outline btn-sm" onClick={retry}>{t.account.retry}</button></div>;
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="h-display text-2xl">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{text}</p>
      {children && <div className="mt-6 flex justify-center">{children}</div>}
    </div>
  );
}

export const SectionTitle = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h1 className="h-display text-2xl sm:text-3xl">{children}</h1>
    {action}
  </div>
);
