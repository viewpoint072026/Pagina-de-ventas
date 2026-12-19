"use client";

import { useState } from "react";
import { useAuth } from "@/components/admin/auth";
import { AdminTitle, Badge, ErrorBox, Loading, useAdminData, useDebounced, useToast } from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDay } from "@/lib/format";

type UserRow = {
  id: string; email: string; firstName: string; lastName: string; phone: string | null; role: "CUSTOMER" | "ADMIN"; status: "ACTIVE" | "SUSPENDED";
  createdAt: string; lastLoginAt: string | null; _count: { orders: number; reservations: number };
};
type Page = { items: UserRow[]; total: number; page: number; pages: number };

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"" | "ADMIN" | "CUSTOMER">("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const params = new URLSearchParams({ page: String(page), ...(dq ? { q: dq } : {}), ...(role ? { role } : {}) });
  const { data, error, reload } = useAdminData<Page>(`/admin/users?${params}`);
  const [actionError, setActionError] = useState<string | null>(null);
  const toast = useToast();

  async function update(u: UserRow, patch: Partial<Pick<UserRow, "role" | "status">>, done: string) {
    setActionError(null);
    try {
      await api(`/admin/users/${u.id}`, { method: "PATCH", json: patch });
      toast.show(done);
      reload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  return (
    <>
      <AdminTitle title="Usuarios" subtitle="Clientes con cuenta y administradores. Cambiar el rol o suspender una cuenta cierra sus sesiones abiertas." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Buscar por nombre o correo" aria-label="Buscar por nombre o correo" className="field h-10 max-w-xs" />
        <div className="flex gap-1" role="group" aria-label="Filtrar por rol">
          {([["", "Todos"], ["ADMIN", "Administradores"], ["CUSTOMER", "Clientes"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => { setRole(k); setPage(1); }} aria-pressed={role === k} className={cx("btn-sm h-10", role === k ? "btn-primary" : "btn-ghost")}>{label}</button>
          ))}
        </div>
        {data && <span className="text-sm text-muted">{data.total} {data.total === 1 ? "usuario" : "usuarios"}</span>}
      </div>
      <ErrorBox message={error ?? actionError} />
      {!data ? (
        !error && <Loading />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-[12px] text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Nombre</th>
                <th className="px-4 py-3 font-semibold">Rol</th>
                <th className="px-4 py-3 font-semibold">Actividad</th>
                <th className="px-4 py-3 font-semibold">Último ingreso</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.firstName} {u.lastName}</p>
                    <p className="text-[12px] text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <Badge tone={u.role === "ADMIN" ? "primary" : "neutral"}>{u.role === "ADMIN" ? "Administrador" : "Cliente"}</Badge>
                      {u.status === "SUSPENDED" && <Badge tone="danger">Suspendida</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{u._count.orders} pedidos · {u._count.reservations} reservas</td>
                  <td className="px-4 py-3 text-muted">{u.lastLoginAt ? formatDay(u.lastLoginAt, { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {u.id === me?.id ? (
                      <span className="text-[12px] text-muted">Tu cuenta</span>
                    ) : (
                      <div className="flex justify-end gap-1.5">
                        <button className="btn-ghost btn-sm h-8 px-3" onClick={() => update(u, { role: u.role === "ADMIN" ? "CUSTOMER" : "ADMIN" }, u.role === "ADMIN" ? "Ya no es administrador." : "Ahora es administrador.")}>
                          {u.role === "ADMIN" ? "Quitar admin" : "Hacer admin"}
                        </button>
                        <button className="btn-ghost btn-sm h-8 px-3" onClick={() => update(u, { status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" }, u.status === "ACTIVE" ? "Cuenta suspendida." : "Cuenta reactivada.")}>
                          {u.status === "ACTIVE" ? "Suspender" : "Reactivar"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted">No hay resultados.</p>}
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-ghost btn-sm disabled:opacity-40">Anterior</button>
          <span className="text-muted">Página {page} de {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="btn-ghost btn-sm disabled:opacity-40">Siguiente</button>
        </div>
      )}
      {toast.node}
    </>
  );
}
