"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MEGA_CATEGORIES, NAV } from "@/lib/site";
import { cx, formatCop } from "@/lib/format";
import { useAuth } from "../store/auth";
import { useCart } from "../store/cart";
import { useFavorites } from "../store/favorites";
import { BagIcon, ChevronRight, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "../icons";
import { Logo } from "./Logo";
import { SearchOverlay } from "./SearchBox";

const MEGA_IMAGES = {
  mujer: "https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&q=80&fit=crop&w=700&h=900",
  hombre: "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&q=80&fit=crop&w=700&h=900",
};

export function Header({ freeShippingFrom = 250000 }: { freeShippingFrom?: number }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { count, setOpen } = useCart();
  const { ids } = useFavorites();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [mega, setMega] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setMenu(false);
    setMega(null);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = menu ? "hidden" : "";
  }, [menu]);

  return (
    <>
      <div className="bg-ink text-paper">
        <div className="container-x flex h-9 items-center justify-center text-[11px] font-medium uppercase tracking-[0.22em]">
          <span className="metal-text">Envío gratis desde {formatCop(freeShippingFrom)} · Cambios gratis por 30 días</span>
        </div>
      </div>
      <header
        className={cx("sticky top-0 z-50 transition-all duration-500", scrolled ? "glass border-b border-line/70 shadow-[0_1px_0_rgba(0,0,0,0.02)]" : "bg-paper border-b border-transparent")}
        onMouseLeave={() => setMega(null)}
      >
        <div className="container-x flex h-16 items-center gap-4 lg:h-[72px]">
          <button className="-ml-2 p-2 lg:hidden" onClick={() => setMenu(true)} aria-label="Abrir menú">
            <MenuIcon />
          </button>
          <Logo className="shrink-0 lg:mr-6 xl:mr-10" />
          <nav className="hidden h-full items-stretch gap-5 lg:flex xl:gap-7" aria-label="Principal">
            {NAV.map((n) => {
              const key = n.label === "Mujer" ? "mujer" : n.label === "Hombre" ? "hombre" : null;
              return (
                <Link
                  key={n.label}
                  href={n.href}
                  onMouseEnter={() => setMega(key)}
                  className={cx("relative flex items-center text-[12px] font-semibold uppercase tracking-[0.18em] transition-colors hover:text-ink", n.label === "Ofertas" ? "text-sale" : "text-ink/80")}
                >
                  <span className="link-underline">{n.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <button onClick={() => setSearch(true)} className="group flex items-center gap-2 p-2 sm:border sm:border-line sm:px-3 sm:py-2 sm:hover:border-ink" aria-label="Buscar">
              <SearchIcon className="h-[19px] w-[19px]" />
              <span className="hidden w-36 text-left text-xs text-mute xl:inline">Buscar productos…</span>
            </button>
            <Link href={user ? "/cuenta" : "/ingresar"} className="hidden p-2 sm:block" aria-label={user ? "Mi cuenta" : "Iniciar sesión"} title={user ? `Hola, ${user.firstName}` : "Iniciar sesión"}>
              <UserIcon className="h-[19px] w-[19px]" />
            </Link>
            <Link href="/favoritos" className="relative p-2" aria-label="Favoritos">
              <HeartIcon className="h-[19px] w-[19px]" />
              {ids.size > 0 && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-ink" />}
            </Link>
            <button onClick={() => setOpen(true)} className="relative p-2" aria-label={`Carrito, ${count} productos`}>
              <BagIcon className="h-[19px] w-[19px]" />
              <span className={cx("absolute -right-0.5 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-paper transition-transform", count ? "scale-100" : "scale-0")}>
                {count}
              </span>
            </button>
          </div>
        </div>

        {/* Mega menú */}
        {mega && (
          <div className="absolute inset-x-0 top-full hidden border-b border-line bg-paper shadow-xl lg:block animate-fade-in" onMouseEnter={() => setMega(mega)}>
            <div className="container-x grid grid-cols-[1fr_1fr_1.2fr] gap-10 py-10">
              <div>
                <p className="eyebrow mb-4">Categorías</p>
                <ul className="grid grid-cols-2 gap-y-3">
                  {MEGA_CATEGORIES.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/tienda?genero=${mega}&categoria=${c.slug}`} className="link-underline text-sm">
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-4">Destacados</p>
                <ul className="space-y-3 text-sm">
                  <li><Link className="link-underline" href={`/tienda?genero=${mega}&etiqueta=nuevo&orden=novedades`}>Novedades</Link></li>
                  <li><Link className="link-underline" href={`/tienda?genero=${mega}&orden=popularidad`}>Más vendidos</Link></li>
                  <li><Link className="link-underline text-sale" href={`/tienda?genero=${mega}&etiqueta=oferta`}>Ofertas</Link></li>
                  <li><Link className="link-underline" href="/colecciones">Colecciones</Link></li>
                  <li><Link className="link-underline font-semibold" href={`/tienda?genero=${mega}`}>Ver todo {mega === "mujer" ? "Mujer" : "Hombre"}</Link></li>
                </ul>
              </div>
              <Link href={`/tienda?genero=${mega}`} className="group relative block aspect-[16/10] overflow-hidden bg-bone">
                <Image src={MEGA_IMAGES[mega as "mujer" | "hombre"]} alt="" fill sizes="480px" className="object-cover transition-transform duration-[1.2s] group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
                <span className="absolute bottom-5 left-5 text-sm font-semibold uppercase tracking-[0.2em] text-white">Nueva temporada →</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Menú móvil */}
      {menu && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="absolute inset-0 bg-ink/40 animate-fade-in" onClick={() => setMenu(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-paper shadow-2xl animate-slide-in-left">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <Logo />
              <button onClick={() => setMenu(false)} aria-label="Cerrar menú" className="p-2">
                <CloseIcon />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-5 py-4">
              {NAV.map((n) => (
                <Link key={n.label} href={n.href} className={cx("flex items-center justify-between border-b border-line py-4 text-sm font-semibold uppercase tracking-[0.18em]", n.label === "Ofertas" && "text-sale")}>
                  {n.label}
                  <ChevronRight className="h-4 w-4" />
                </Link>
              ))}
              <p className="eyebrow mb-3 mt-8">Categorías</p>
              <div className="grid grid-cols-2 gap-2">
                {MEGA_CATEGORIES.map((c) => (
                  <Link key={c.slug} href={`/tienda?categoria=${c.slug}`} className="border border-line px-3 py-3 text-sm">
                    {c.name}
                  </Link>
                ))}
              </div>
            </nav>
            <div className="border-t border-line p-5">
              <Link href={user ? "/cuenta" : "/ingresar"} className="btn-primary w-full">
                <UserIcon className="h-4 w-4" />
                {user ? `Hola, ${user.firstName}` : "Ingresar o registrarse"}
              </Link>
            </div>
          </div>
        </div>
      )}
      <SearchOverlay open={search} onClose={() => setSearch(false)} />
    </>
  );
}
