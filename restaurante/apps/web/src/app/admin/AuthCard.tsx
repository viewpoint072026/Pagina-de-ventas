import Link from "next/link";
import { FlameIcon } from "@/components/icons";

/** Tarjeta centrada para ingresar y recuperar la contraseña del panel. */
export function AuthCard({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-2 px-4 py-12">
      <div className="w-full max-w-[420px]">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-fg">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-on-primary"><FlameIcon className="h-5 w-5" /></span>
          <span className="h-display text-2xl">Panel</span>
        </Link>
        <div className="card p-7 shadow-sm sm:p-8">
          <h1 className="h-display text-2xl">{title}</h1>
          {lead && <p className="mt-1.5 text-sm text-muted">{lead}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
