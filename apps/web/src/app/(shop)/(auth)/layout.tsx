import Image from "next/image";

const IMG = "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&q=80&fit=crop&w=1400&h=1800";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-x grid min-h-[78vh] items-stretch gap-10 py-10 lg:grid-cols-2 lg:py-14">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <Image src={IMG} alt="" fill sizes="50vw" className="object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-paper">
          <p className="eyebrow text-steel-300">Miembros</p>
          <p className="mt-3 text-3xl font-light leading-snug">
            Favoritos, pedidos y direcciones <span className="metal-text font-semibold">en un solo lugar.</span>
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center">
        <div className="w-full max-w-md animate-fade-up">{children}</div>
      </div>
    </div>
  );
}
