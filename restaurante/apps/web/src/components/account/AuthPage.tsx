import { Suspense } from "react";

/** Página corta y centrada para ingresar, registrarse y recuperar la contraseña. */
export function AuthPage({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <div className="container-x py-12 lg:py-20">
      <div className="mx-auto max-w-lg">
        <h1 className="h-display text-4xl">{title}</h1>
        {lead && <p className="mt-3 leading-relaxed text-muted">{lead}</p>}
        <div className="card mt-8 p-6 sm:p-8">
          <Suspense fallback={<div className="skeleton h-72" />}>{children}</Suspense>
        </div>
      </div>
    </div>
  );
}
