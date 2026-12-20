import Link from "next/link";
import { Logo } from "@/components/layout/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-6 text-center text-paper">
      <Logo light />
      <p className="mt-16 font-display text-7xl font-bold tracking-[0.2em] metal-text sm:text-9xl">404</p>
      <p className="mt-6 text-lg font-light text-steel-300">Esta página no existe o el producto ya no está disponible.</p>
      <div className="mt-10 flex gap-3">
        <Link href="/" className="btn-light">Ir al inicio</Link>
        <Link href="/tienda" className="btn-ghost-light">Ver la tienda</Link>
      </div>
    </div>
  );
}
