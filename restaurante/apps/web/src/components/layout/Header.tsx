"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { parsePublicPath } from "@/i18n/routes";
import { cx } from "@/lib/format";
import { NAV_MAIN, telHref } from "@/lib/site";
import { useSite } from "../SiteProvider";
import { useAuth } from "../AuthProvider";
import { ChevronRight, CloseIcon, MenuIcon, PhoneIcon, PinIcon, UserIcon } from "../icons";
import { ActionButtons } from "./ActionButtons";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { OpenStatus } from "./OpenStatus";

export function Header() {
  const { t, href } = useI18n();
  const { site, location } = useSite();
  const { user } = useAuth();
  const pathname = usePathname() ?? "/";
  const current = parsePublicPath(pathname).internalPath;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const trigger = menuButton.current;
    // El foco se queda dentro del menú mientras está abierto y vuelve al botón al cerrarlo.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      if (e.key !== "Tab") return;
      const items = menu.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (!items?.length) return;
      const [first, last] = [items[0], items[items.length - 1]];
      const active = document.activeElement;
      const outside = !menu.current!.contains(active);
      if (e.shiftKey ? active === first || outside : active === last || outside) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  const isActive = (path: string) => current === path || current.startsWith(`${path}/`);

  return (
    <>
      {/* Franja superior: lo esencial arriba (estado, dirección, teléfono e idioma). */}
      <section aria-label={t.a11y.topBar} className="hidden bg-inverse text-on-inverse md:block">
        <div className="container-x flex h-10 items-center gap-6 text-xs">
          <OpenStatus />
          <span className="inline-flex items-center gap-1.5 text-on-inverse/80">
            <PinIcon className="h-3.5 w-3.5" />
            {location.address}{location.neighborhood ? `, ${location.neighborhood}` : ""} · {location.city}
          </span>
          <a href={telHref(site.phone)} className="ml-auto inline-flex items-center gap-1.5 text-on-inverse/80 hover:text-on-inverse">
            <PhoneIcon className="h-3.5 w-3.5" />
            {site.phone}
          </a>
          <LanguageSwitcher onInverse className="h-7" />
        </div>
      </section>

      <header className={cx("sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300", scrolled ? "border-line bg-bg/90 shadow-sm backdrop-blur-xl" : "border-transparent bg-bg")}>
        <div className="container-x flex h-16 items-center gap-4 lg:h-20">
          <Logo name={site.name} logoUrl={site.logoUrl} href={href("/")} homeLabel={t.a11y.home} className="shrink-0" />
          <nav aria-label={t.a11y.mainNav} className="mx-auto hidden items-center gap-4 lg:flex xl:gap-8">
            {NAV_MAIN.map((n) => (
              <Link
                key={n.key}
                href={href(n.path)}
                aria-current={isActive(n.path) ? "page" : undefined}
                className={cx("text-[15px] font-medium transition-colors hover:text-fg", isActive(n.path) ? "text-fg" : "text-fg/75")}
              >
                <span className={cx("link-underline", isActive(n.path) && "after:origin-left after:scale-x-100")}>{t.nav[n.key]}</span>
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <LanguageSwitcher className="md:hidden" />
            {/* /cuenta lleva a ingresar si no hay sesión. */}
            <Link href={href("/cuenta")} aria-label={user ? `${t.nav.account}: ${user.firstName}` : t.nav.signIn} title={user ? t.nav.account : t.nav.signIn} aria-current={isActive("/cuenta") ? "page" : undefined} className="relative hidden h-10 w-10 place-items-center rounded-full hover:bg-surface-2 md:grid">
              <UserIcon className="h-[22px] w-[22px]" />
              {user && <span aria-hidden className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full border-2 border-bg bg-primary" />}
            </Link>
            <ActionButtons className="hidden sm:flex" />
            <button ref={menuButton} type="button" onClick={() => setOpen(true)} className="-mr-2 p-2 lg:hidden" aria-label={t.a11y.openMenu} aria-expanded={open} aria-controls="menu-movil">
              <MenuIcon className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Menú móvil */}
      {open && (
        <div ref={menu} className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={t.a11y.mainNav} id="menu-movil">
          <div className="absolute inset-0 bg-carbon/50 animate-fade-in" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-bg shadow-2xl animate-slide-in-left">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <Logo name={site.name} logoUrl={site.logoUrl} href={href("/")} homeLabel={t.a11y.home} />
              <button type="button" onClick={() => setOpen(false)} aria-label={t.a11y.closeMenu} className="-mr-2 p-2" autoFocus>
                <CloseIcon className="h-6 w-6" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-5 py-2">
              {NAV_MAIN.map((n) => (
                <Link
                  key={n.key}
                  href={href(n.path)}
                  aria-current={isActive(n.path) ? "page" : undefined}
                  className={cx("h-display flex items-center justify-between border-b border-line py-4 text-2xl", isActive(n.path) && "text-primary")}
                >
                  {t.nav[n.key]}
                  <ChevronRight className="h-5 w-5 text-muted" />
                </Link>
              ))}
            </nav>
            <div className="space-y-4 border-t border-line p-5 text-sm">
              <Link href={href("/cuenta")} className="flex items-center gap-2 font-semibold">
                <UserIcon className="h-4 w-4" />
                {user ? `${t.nav.account} · ${user.firstName}` : t.nav.signIn}
              </Link>
              <OpenStatus />
              <a href={telHref(site.phone)} className="flex items-center gap-2 text-muted">
                <PhoneIcon className="h-4 w-4" />
                {site.phone}
              </a>
              <ActionButtons size="md" full />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
