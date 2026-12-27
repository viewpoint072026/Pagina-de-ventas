"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FormError, FormField } from "@/components/events/ui";
import { useSite } from "@/components/SiteProvider";
import { PlusIcon } from "@/components/icons";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { coverage, MAX_ADDRESSES, type Address } from "@/lib/account";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import type { OrderOptions } from "@/lib/orders";
import { PHONE_RULE } from "@/lib/reservations";
import { Empty, Loading, SectionTitle, useAccountData } from "./AccountShell";

export function Addresses() {
  const { t } = useI18n();
  const a = t.account.addresses;
  const { data, error, load } = useAccountData<Address[]>("/me/addresses");
  /** null = cerrado; "new" o el id que se edita. */
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const full = (data?.length ?? 0) >= MAX_ADDRESSES;

  const run = async (fn: () => Promise<unknown>) => {
    setFailed(null);
    try {
      await fn();
      setAsking(null);
    } catch (e) {
      setFailed(errorMessage(e));
    }
    await load();
  };
  const done = () => {
    setEditing(null);
    void load();
  };

  return (
    <>
      <SectionTitle action={data && !full && editing !== "new" && <button type="button" className="btn-primary btn-sm" onClick={() => setEditing("new")}><PlusIcon className="h-4 w-4" /> {a.add}</button>}>{t.account.nav.addresses}</SectionTitle>
      {full && <p className="mb-4 text-sm text-muted">{fill(a.limit, { n: String(MAX_ADDRESSES) })}</p>}
      {failed && <div className="mb-4"><FormError message={failed} /></div>}
      {editing === "new" && <div className="mb-6"><AddressForm onDone={done} onCancel={() => setEditing(null)} /></div>}
      {!data ? <Loading error={error} retry={load} /> : !data.length ? (
        editing !== "new" && <Empty title={a.empty} text={a.emptyText} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.map((x) => (
            <li key={x.id} className={cx(editing === x.id && "md:col-span-2")}>
              {editing === x.id ? <AddressForm address={x} onDone={done} onCancel={() => setEditing(null)} /> : (
                <div className="card flex h-full flex-col p-5 text-sm">
                  <p className="flex flex-wrap items-center gap-2 text-base font-semibold">{x.label} {x.isDefault && <span className="tag bg-ok/12 text-ok">{a.default}</span>}</p>
                  <p className="mt-2">{x.line1}{x.line2 ? `, ${x.line2}` : ""}</p>
                  <p className="text-muted">{[x.neighborhood, x.city].filter(Boolean).join(", ")}</p>
                  <p className="mt-1 text-muted">{x.fullName} · {x.phone}</p>
                  {x.notes && <p className="mt-1 text-muted">{x.notes}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4 font-semibold">
                    {asking === x.id ? (
                      <>
                        <span>{a.deleteQuestion}</span>
                        <button type="button" className="text-danger underline underline-offset-2" onClick={() => void run(() => api(`/me/addresses/${x.id}`, { method: "DELETE" }))}>{a.deleteConfirm}</button>
                        <button type="button" className="underline underline-offset-2" onClick={() => setAsking(null)}>{t.account.cancel}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="underline underline-offset-2" aria-label={`${a.edit}: ${x.label}`} onClick={() => setEditing(x.id)}>{a.edit}</button>
                        {!x.isDefault && <button type="button" className="underline underline-offset-2" onClick={() => void run(() => { const { id, ...body } = x; return api(`/me/addresses/${id}`, { method: "PUT", json: { ...body, neighborhood: x.neighborhood ?? "", isDefault: true } }); })}>{a.makeDefault}</button>}
                        <button type="button" className="text-danger underline underline-offset-2" aria-label={`${a.delete}: ${x.label}`} onClick={() => setAsking(x.id)}>{a.delete}</button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AddressForm({ address, onDone, onCancel }: { address?: Address; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const a = t.account.addresses;
  const o = t.orders;
  const { user } = useAuth();
  const { site, location } = useSite();
  const cities = [...new Map([...site.locations.map((l) => [l.city, l.department] as const), ...(address ? [[address.city, address.department] as const] : [])])];
  const [form, setForm] = useState({
    label: address?.label ?? "",
    fullName: address?.fullName ?? (user ? `${user.firstName} ${user.lastName}` : ""),
    phone: address?.phone ?? user?.phone ?? "",
    line1: address?.line1 ?? "",
    line2: address?.line2 ?? "",
    neighborhood: address?.neighborhood ?? "",
    city: address?.city ?? location.city,
    notes: address?.notes ?? "",
  });
  const [options, setOptions] = useState<OrderOptions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  // Barrios con domicilio: se sugieren al escribir. Si no cargan, el campo sigue siendo libre.
  useEffect(() => {
    api<OrderOptions>("/orders/options").then(setOptions).catch(() => {});
  }, []);
  const covered = options?.locations.filter((l) => l.city === form.city).flatMap((l) => l.zones.flatMap((z) => z.neighborhoods)) ?? [];
  const reach = options && coverage(form, options.locations);
  const hint = options && form.neighborhood.trim().length > 2 ? (reach ? a.covered : a.notCovered) : undefined;

  return (
    <form
      className="card space-y-5 p-5 sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!PHONE_RULE.test(form.phone.replace(/[\s().-]/g, ""))) return setError(t.account.auth.errors.phone);
        setBusy(true);
        setError(null);
        try {
          await api(address ? `/me/addresses/${address.id}` : "/me/addresses", { method: address ? "PUT" : "POST", json: { ...form, neighborhood: reach?.neighborhood ?? form.neighborhood, department: cities.find(([c]) => c === form.city)?.[1] ?? form.city } });
          onDone();
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <h2 className="h-display text-xl">{address ? a.editTitle : a.add}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={a.label}>{(id) => <input id={id} required maxLength={40} placeholder={a.labelPlaceholder} className="field" value={form.label} onChange={set("label")} />}</FormField>
        <FormField label={a.city}>{(id) => <select id={id} className="field" value={form.city} onChange={set("city")}>{cities.map(([c]) => <option key={c}>{c}</option>)}</select>}</FormField>
        <FormField label={o.neighborhood} hint={hint}>
          {(id, by) => (
            <>
              <input id={id} aria-describedby={by} required minLength={2} maxLength={80} list={`${id}-list`} autoComplete="off" className="field" value={form.neighborhood} onChange={set("neighborhood")} />
              <datalist id={`${id}-list`}>{[...new Set(covered)].map((n) => <option key={n} value={n} />)}</datalist>
            </>
          )}
        </FormField>
        <FormField label={o.address}>{(id) => <input id={id} required minLength={5} maxLength={160} autoComplete="address-line1" placeholder={o.addressPlaceholder} className="field" value={form.line1} onChange={set("line1")} />}</FormField>
        <FormField label={o.address2} className="sm:col-span-2">{(id) => <input id={id} maxLength={120} autoComplete="address-line2" placeholder={o.address2Placeholder} className="field" value={form.line2} onChange={set("line2")} />}</FormField>
        <FormField label={a.fullName}>{(id) => <input id={id} required minLength={2} maxLength={80} autoComplete="name" className="field" value={form.fullName} onChange={set("fullName")} />}</FormField>
        <FormField label={o.phone}>{(id) => <input id={id} type="tel" inputMode="tel" required autoComplete="tel" placeholder="300 123 4567" className="field" value={form.phone} onChange={set("phone")} />}</FormField>
        <FormField label={a.notes} className="sm:col-span-2">{(id) => <input id={id} maxLength={400} placeholder={o.notesPlaceholder} className="field" value={form.notes} onChange={set("notes")} />}</FormField>
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn-primary">{busy ? t.account.saving : t.account.save}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>{t.account.cancel}</button>
      </div>
    </form>
  );
}
