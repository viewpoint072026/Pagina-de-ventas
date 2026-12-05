"use client";

import { useState } from "react";
import { useAuth } from "@/components/store/auth";
import { useToast } from "@/components/store/toast";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { User } from "@/lib/types";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { notify } = useToast();
  const [f, setF] = useState({ firstName: user!.firstName, lastName: user!.lastName, phone: user!.phone ?? "", marketingOptIn: user!.marketingOptIn });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [err, setErr] = useState("");
  const [pwErr, setPwErr] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <div className="grid gap-10 xl:grid-cols-2">
      <form
        className="space-y-4 border border-line bg-white p-6"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setErr("");
          setSaving(true);
          try {
            const u = await api<User>("/me", { method: "PATCH", json: { ...f, phone: f.phone ? f.phone.replace(/[\s-]/g, "") : undefined } });
            setUser(u);
            notify("Datos actualizados", { tone: "success" });
          } catch (e2) {
            setErr(errorMessage(e2));
          } finally {
            setSaving(false);
          }
        }}
      >
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em]">Datos personales</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="pf-fn">Nombre</label>
            <input id="pf-fn" className="field" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="pf-ln">Apellidos</label>
            <input id="pf-ln" className="field" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="pf-em">Correo</label>
          <input id="pf-em" className="field bg-bone" value={user!.email} disabled />
        </div>
        <div>
          <label className="label" htmlFor="pf-ph">Celular</label>
          <input id="pf-ph" className="field" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="300 123 4567" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-ink" checked={f.marketingOptIn} onChange={(e) => setF({ ...f, marketingOptIn: e.target.checked })} />
          Recibir novedades y ofertas por correo
        </label>
        {err && <p className="text-sm text-sale">{err}</p>}
        <button disabled={saving} className="btn-primary">{saving ? "Guardando…" : "Guardar cambios"}</button>
        <p className="text-xs text-mute">Cliente desde {formatDate(user!.createdAt)}</p>
      </form>

      <form
        className="space-y-4 border border-line bg-white p-6"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setPwErr("");
          if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(pw.newPassword)) return setPwErr("La nueva contraseña debe tener mínimo 8 caracteres, con letras y números");
          try {
            await api("/auth/change-password", { method: "POST", json: pw });
            setPw({ currentPassword: "", newPassword: "" });
            notify("Contraseña actualizada. Cerramos tus otras sesiones.", { tone: "success" });
          } catch (e2) {
            setPwErr(errorMessage(e2));
          }
        }}
      >
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em]">Seguridad</p>
        <div>
          <label className="label" htmlFor="pw-cur">Contraseña actual</label>
          <input id="pw-cur" type="password" autoComplete="current-password" className="field" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="pw-new">Nueva contraseña</label>
          <input id="pw-new" type="password" autoComplete="new-password" className="field" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
        </div>
        {pwErr && <p className="text-sm text-sale">{pwErr}</p>}
        <button className="btn-outline">Cambiar contraseña</button>
      </form>
    </div>
  );
}
