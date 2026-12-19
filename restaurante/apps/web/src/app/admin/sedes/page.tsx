"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminTitle, Badge, DAYS, ErrorBox, Loading, Panel, useAdminData } from "@/components/admin/ui";
import { PlusIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/api";
import { formatShifts, type WeeklyHours } from "@/lib/hours";
import { slugify } from "./shared";

type LocationRow = {
  id: string; slug: string; name: string; address: string; neighborhood: string | null; city: string; isMain: boolean; active: boolean; hours: WeeklyHours;
  _count: { reservations: number; orders: number; areas: number; deliveryZones: number };
};

export default function AdminLocations() {
  const { data, error } = useAdminData<LocationRow[]>("/admin/locations");
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [department, setDepartment] = useState("");
  const [address, setAddress] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  return (
    <>
      <AdminTitle
        title="Sedes y horarios"
        subtitle="Dirección, contacto, horario semanal y festivos de cada sede. La sede principal es la que aparece en el encabezado y el pie del sitio."
        actions={<button onClick={() => setCreating((v) => !v)} className="btn-primary btn-sm"><PlusIcon className="h-4 w-4" /> Nueva sede</button>}
      />
      <ErrorBox message={error} />
      {creating && (
        <Panel title="Nueva sede" className="mb-6">
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setCreateError(null);
              try {
                const l = await api<{ id: string }>("/admin/locations", {
                  method: "POST",
                  json: { name, slug: slugify(name), address, city, department, isMain: false, active: true },
                });
                router.push(`/admin/sedes/${l.id}`);
              } catch (err) {
                setCreateError(errorMessage(err));
              }
            }}
          >
            <div><label className="label" htmlFor="n">Nombre</label><input id="n" required className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Casa Leña Usaquén" /></div>
            <div><label className="label" htmlFor="a">Dirección</label><input id="a" required className="field" value={address} onChange={(e) => setAddress(e.target.value)} /></div>
            <div><label className="label" htmlFor="c">Ciudad</label><input id="c" required className="field" value={city} onChange={(e) => setCity(e.target.value)} /></div>
            <div><label className="label" htmlFor="d">Departamento</label><input id="d" required className="field" value={department} onChange={(e) => setDepartment(e.target.value)} /></div>
            <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
              <button type="submit" className="btn-primary btn-sm">Crear y configurar horario</button>
              {createError && <p role="alert" className="text-[13px] text-danger">{createError}</p>}
            </div>
          </form>
        </Panel>
      )}
      {!data ? (
        !error && <Loading />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.map((l) => (
            <Link key={l.id} href={`/admin/sedes/${l.id}`} className="card block p-5 transition-colors hover:border-fg/30">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{l.name}</p>
                  <p className="text-sm text-muted">{l.address}{l.neighborhood ? `, ${l.neighborhood}` : ""} · {l.city}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {l.isMain && <Badge tone="primary">Principal</Badge>}
                  {!l.active && <Badge tone="danger">Inactiva</Badge>}
                </div>
              </div>
              <dl className="mt-4 space-y-1 text-[13px]">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <div key={d} className="flex justify-between gap-4">
                    <dt className="text-muted">{DAYS[d]}</dt>
                    <dd className="text-right tabular-nums">{l.hours[d].length ? formatShifts(l.hours[d], "es") : "Cerrado"}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-[12px] text-muted">
                {l._count.areas} zonas del salón · {l._count.deliveryZones} zonas de domicilio · {l._count.reservations} reservas · {l._count.orders} pedidos
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
