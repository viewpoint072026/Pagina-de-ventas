"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BagIcon, BookIcon, GiftIcon, CalendarIcon, ChartIcon, ChatIcon, CloseIcon, ExternalIcon, FlameIcon, ImageIcon, LogoutIcon, MenuIcon, PercentIcon, SettingsIcon, StarIcon, StoreIcon, TicketIcon, UsersIcon,
} from "@/components/icons";
import { cx } from "@/lib/format";
import { useAuth } from "./auth";

type NavItem = { href: string; label: string; icon: (p: { className?: string }) => React.ReactNode; task?: number };

/** Secciones del panel. Las que tienen `task` llegan en esa tarea del plan y se muestran desactivadas. */
const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Operación",
    items: [
      { href: "/admin", label: "Resumen del día", icon: ChartIcon },
      { href: "/admin/reservas", label: "Reservas", icon: CalendarIcon },
      { href: "/admin/pedidos", label: "Pedidos", icon: BagIcon },
      { href: "/admin/mensajes", label: "Mensajes y boletín", icon: ChatIcon },
    ],
  },
  {
    title: "Contenido",
    items: [
      { href: "/admin/menu", label: "Menú", icon: BookIcon },
      { href: "/admin/eventos", label: "Eventos", icon: TicketIcon },
      { href: "/admin/tarjetas-regalo", label: "Tarjetas de regalo", icon: GiftIcon },
      { href: "/admin/cupones", label: "Cupones", icon: PercentIcon },
      { href: "/admin/resenas", label: "Reseñas", icon: StarIcon },
      { href: "/admin/galeria", label: "Galería", icon: ImageIcon },
      { href: "/admin/equipo", label: "Equipo", icon: FlameIcon },
    ],
  },
  {
    title: "Restaurante",
    items: [
      { href: "/admin/configuracion", label: "Configuración", icon: SettingsIcon },
      { href: "/admin/sedes", label: "Sedes y horarios", icon: StoreIcon },
      { href: "/admin/usuarios", label: "Usuarios", icon: UsersIcon },
    ],
  },
];

/** Páginas del panel que no piden sesión. */
const PUBLIC = ["/admin/ingresar", "/admin/recuperar", "/admin/restablecer"];

/** Armazón del panel: menú lateral y control de acceso (solo rol ADMIN; la API también lo exige). */
export function AdminShell({ children, restaurantName }: { children: React.ReactNode; restaurantName: string }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "/admin";
  const [open, setOpen] = useState(false);
  const isPublic = PUBLIC.includes(pathname);

  useEffect(() => {
    if (!isPublic && !loading && !user) router.replace(`/admin/ingresar?next=${encodeURIComponent(pathname)}`);
  }, [isPublic, loading, user, router, pathname]);
  useEffect(() => setOpen(false), [pathname]);

  if (isPublic) return <>{children}</>;
  if (loading || !user) return <div className="flex min-h-screen items-center justify-center text-sm text-muted">Verificando acceso…</div>;
  if (user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="h-display text-2xl">Acceso restringido</p>
        <p className="text-sm text-muted">La cuenta {user.email} no tiene permisos de administración.</p>
        <div className="flex gap-2">
          <button onClick={() => logout()} className="btn-outline btn-sm">Usar otra cuenta</button>
          <Link href="/" className="btn-primary btn-sm">Ir al sitio</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[256px_1fr]">
      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col overflow-y-auto bg-inverse py-6 text-on-inverse transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-6 flex items-center justify-between px-6">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-on-inverse/10 text-highlight"><FlameIcon className="h-5 w-5" /></span>
            <span>
              <span className="h-display block text-lg leading-tight">{restaurantName}</span>
              <span className="block text-[11px] tracking-[0.2em] text-inverse-muted uppercase">Panel</span>
            </span>
          </Link>
          <button onClick={() => setOpen(false)} className="lg:hidden" aria-label="Cerrar menú"><CloseIcon /></button>
        </div>
        <nav className="flex flex-col gap-5 px-3" aria-label="Panel">
          {NAV.map((group) => (
            <div key={group.title}>
              <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.16em] text-inverse-muted uppercase">{group.title}</p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map(({ href, label, icon: Icon, task }) => {
                  const on = href === "/admin" ? pathname === href : pathname.startsWith(href);
                  if (task) {
                    return (
                      <li key={href}>
                        <span className="flex cursor-not-allowed items-center gap-3 rounded-btn px-3 py-2 text-[14px] text-on-inverse/40" title={`Llega en la tarea ${task} del plan`}>
                          <Icon className="h-[18px] w-[18px]" /> {label}
                          <span className="ml-auto rounded-full border border-on-inverse/15 px-1.5 text-[10px]">T{task}</span>
                        </span>
                      </li>
                    );
                  }
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={on ? "page" : undefined}
                        className={cx("flex items-center gap-3 rounded-btn px-3 py-2 text-[14px] transition-colors", on ? "bg-on-inverse/12 text-on-inverse" : "text-on-inverse/75 hover:bg-on-inverse/6 hover:text-on-inverse")}
                      >
                        <Icon className="h-[18px] w-[18px]" /> {label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-on-inverse/10 px-3 pt-4">
          <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-btn px-3 py-2 text-[14px] text-on-inverse/75 hover:text-on-inverse">
            <ExternalIcon className="h-[18px] w-[18px]" /> Ver el sitio
          </a>
          <button
            onClick={async () => {
              await logout();
              router.replace("/admin/ingresar");
            }}
            className="flex w-full items-center gap-3 rounded-btn px-3 py-2 text-[14px] text-on-inverse/75 hover:text-on-inverse"
          >
            <LogoutIcon className="h-[18px] w-[18px]" /> Cerrar sesión
          </button>
          <p className="truncate px-3 pt-1 text-[12px] text-inverse-muted">{user.email}</p>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-carbon/50 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Abrir menú"><MenuIcon /></button>
          <p className="font-semibold">Panel · {restaurantName}</p>
        </header>
        <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
