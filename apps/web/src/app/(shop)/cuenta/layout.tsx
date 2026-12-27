"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/store/auth";
import { cx } from "@/lib/format";

const TABS = [
  { href: "/cuenta", label: "Perfil" },
  { href: "/cuenta/pedidos", label: "Mis pedidos" },
  { href: "/cuenta/direcciones", label: "Direcciones" },
  { href: "/favoritos", label: "Favoritos" },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/ingresar?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (!user) return <div className="container-x py-28 text-center text-sm text-mute">Cargando tu cuenta…</div>;

  return (
    <div className="container-x pt-10">
      <p className="eyebrow">Mi cuenta</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Hola, {user.firstName}</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-0 [scrollbar-width:none]" aria-label="Mi cuenta">
          {TABS.map((t) => {
            const on = t.href === "/cuenta" ? pathname === "/cuenta" : pathname.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} className={cx("shrink-0 border-ink px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.16em] lg:border-l-2", on ? "lg:border-ink bg-white" : "text-mute lg:border-transparent hover:text-ink")}>
                {t.label}
              </Link>
            );
          })}
          {user.role === "ADMIN" && (
            <Link href="/admin" className="shrink-0 px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-mute hover:text-ink lg:border-l-2 lg:border-transparent">
              Panel admin
            </Link>
          )}
          <button
            onClick={async () => {
              await logout();
              router.replace("/");
            }}
            className="shrink-0 px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.16em] text-mute hover:text-sale lg:border-l-2 lg:border-transparent"
          >
            Cerrar sesión
          </button>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
