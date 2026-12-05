"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/store/auth";
import { BoxIcon, ChartIcon, ChatIcon, CloseIcon, LayersIcon, LogoutIcon, MenuIcon, StarIcon, TagIcon, UsersIcon, GridIcon, BagIcon } from "@/components/icons";
import { cx } from "@/lib/format";
import { SITE } from "@/lib/site";

const NAV = [
  { href: "/admin", label: "Resumen", icon: ChartIcon },
  { href: "/admin/pedidos", label: "Pedidos", icon: BagIcon },
  { href: "/admin/productos", label: "Productos", icon: GridIcon },
  { href: "/admin/inventario", label: "Inventario", icon: BoxIcon },
  { href: "/admin/categorias", label: "Categorías y marcas", icon: LayersIcon },
  { href: "/admin/cupones", label: "Descuentos", icon: TagIcon },
  { href: "/admin/usuarios", label: "Usuarios", icon: UsersIcon },
  { href: "/admin/resenas", label: "Reseñas", icon: (p: { className?: string }) => <StarIcon {...p} filled={false} /> },
  { href: "/admin/mensajes", label: "Mensajes", icon: ChatIcon },
];

/** Panel independiente de la tienda: solo cuentas con rol ADMIN (la API también lo exige). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace(`/ingresar?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);
  useEffect(() => setOpen(false), [pathname]);

  if (loading || !user) return <div className="flex min-h-screen items-center justify-center text-sm text-mute">Verificando acceso…</div>;
  if (user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <p className="text-xl font-semibold">Acceso restringido</p>
        <p className="text-sm text-mute">Tu cuenta no tiene permisos de administración.</p>
        <Link href="/" className="btn-primary">Volver a la tienda</Link>
      </div>
    );
  }

  const nav = (
    <nav className="flex flex-col gap-0.5 px-3">
      {NAV.map(({ href, label, icon: Icon }) => {
        const on = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={cx("flex items-center gap-3 px-3 py-2.5 text-[13px] transition-colors", on ? "bg-white/10 text-paper" : "text-steel-400 hover:bg-white/5 hover:text-paper")}>
            <Icon className="h-[18px] w-[18px]" /> {label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f4f4f3] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className={cx("fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col bg-ink py-6 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="mb-8 flex items-center justify-between px-6">
          <div>
            <p className="font-display text-sm font-bold tracking-[0.3em] text-paper">{SITE.name.split(" ")[0]}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-steel-500">Administración</p>
          </div>
          <button onClick={() => setOpen(false)} className="text-paper lg:hidden" aria-label="Cerrar menú"><CloseIcon /></button>
        </div>
        {nav}
        <div className="mt-auto space-y-1 border-t border-white/10 px-3 pt-4">
          <Link href="/" className="flex items-center gap-3 px-3 py-2 text-[13px] text-steel-400 hover:text-paper">↗ Ver tienda</Link>
          <button onClick={async () => { await logout(); router.replace("/"); }} className="flex w-full items-center gap-3 px-3 py-2 text-[13px] text-steel-400 hover:text-paper">
            <LogoutIcon className="h-[18px] w-[18px]" /> Cerrar sesión
          </button>
          <p className="px-3 pt-2 text-[11px] text-steel-500">{user.email}</p>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Abrir menú"><MenuIcon /></button>
          <p className="text-sm font-semibold">Administración</p>
        </header>
        <main className="mx-auto max-w-[1300px] px-4 py-8 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
