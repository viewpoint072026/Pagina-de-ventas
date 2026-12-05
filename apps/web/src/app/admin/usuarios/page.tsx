"use client";

import { useState } from "react";
import { AdminTitle, ErrorBox, Loading, Pager, SearchInput, Table, useAdminData, useDebounced } from "@/components/admin/ui";
import { useAuth } from "@/components/store/auth";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { cx, formatDate } from "@/lib/format";
import type { Paged } from "@/lib/types";

type U = { id: string; email: string; firstName: string; lastName: string; phone: string | null; role: "CUSTOMER" | "ADMIN"; status: "ACTIVE" | "SUSPENDED"; createdAt: string; lastLoginAt: string | null; _count: { orders: number } };

export default function UsersPage() {
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, error, setData } = useAdminData<Paged<U>>(`/admin/users?${new URLSearchParams({ page: String(page), ...(dq ? { q: dq } : {}) })}`);

  const update = async (u: U, patch: Partial<Pick<U, "role" | "status">>, confirmText: string) => {
    if (!window.confirm(confirmText)) return;
    try {
      const r = await api<Pick<U, "id" | "role" | "status">>(`/admin/users/${u.id}`, { method: "PATCH", json: patch });
      if (data) setData({ ...data, items: data.items.map((x) => (x.id === u.id ? { ...x, ...r } : x)) });
      notify("Usuario actualizado", { tone: "success" });
    } catch (e) {
      notify(errorMessage(e), { tone: "error" });
    }
  };

  return (
    <>
      <AdminTitle title="Usuarios" subtitle="Cambiar el rol o suspender una cuenta cierra sus sesiones abiertas." />
      <div className="mb-4"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Nombre o correo" /></div>
      <ErrorBox message={error} />
      {!data ? <Loading /> : (
        <>
          <Table head={["Usuario", "Registro", "Pedidos", "Rol", "Estado", ""]} empty={data.items.length === 0}>
            {data.items.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">{u.firstName} {u.lastName}<p className="text-xs text-mute">{u.email}{u.phone && ` · ${u.phone}`}</p></td>
                <td className="px-4 py-3 text-xs text-mute">{formatDate(u.createdAt)}<br />{u.lastLoginAt ? `Último acceso ${formatDate(u.lastLoginAt)}` : "Sin accesos"}</td>
                <td className="px-4 py-3 tabular-nums">{u._count.orders}</td>
                <td className="px-4 py-3"><span className={cx("badge", u.role === "ADMIN" ? "bg-ink text-paper" : "bg-bone")}>{u.role === "ADMIN" ? "Admin" : "Cliente"}</span></td>
                <td className={cx("px-4 py-3 text-xs", u.status === "SUSPENDED" && "text-sale")}>{u.status === "ACTIVE" ? "Activo" : "Suspendido"}</td>
                <td className="px-4 py-3 text-right text-xs">
                  {u.id !== me?.id && (
                    <>
                      <button onClick={() => update(u, { role: u.role === "ADMIN" ? "CUSTOMER" : "ADMIN" }, u.role === "ADMIN" ? `¿Quitar permisos de administración a ${u.email}?` : `¿Dar acceso total al panel a ${u.email}?`)} className="mr-3 hover:underline">
                        {u.role === "ADMIN" ? "Quitar admin" : "Hacer admin"}
                      </button>
                      <button onClick={() => update(u, { status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" }, u.status === "ACTIVE" ? `¿Suspender a ${u.email}? No podrá iniciar sesión.` : `¿Reactivar a ${u.email}?`)} className={cx("hover:underline", u.status === "ACTIVE" && "text-sale")}>
                        {u.status === "ACTIVE" ? "Suspender" : "Reactivar"}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}
