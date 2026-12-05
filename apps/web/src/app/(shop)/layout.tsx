import { CartDrawer } from "@/components/layout/CartDrawer";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";

const FREE_FROM = Number(process.env.NEXT_PUBLIC_FREE_SHIPPING_FROM ?? 250000);

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
        Saltar al contenido
      </a>
      <Header freeShippingFrom={FREE_FROM} />
      <main id="contenido" className="min-h-[60vh]">
        {children}
      </main>
      <Footer />
      <CartDrawer freeShippingFrom={FREE_FROM} />
    </>
  );
}
