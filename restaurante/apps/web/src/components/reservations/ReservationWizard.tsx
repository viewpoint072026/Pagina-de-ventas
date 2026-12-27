"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useSite } from "@/components/SiteProvider";
import { CalendarIcon, CheckIcon, ClockIcon, PinIcon, UsersIcon } from "@/components/icons";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { cx } from "@/lib/format";
import { bogotaDate, formatTime } from "@/lib/hours";
import { buildIcs, EMAIL_RULE, googleCalendarUrl, OCCASIONS, PHONE_RULE, type ReservationOptions, type ReservationView } from "@/lib/reservations";
import { mapsHref, telHref, whatsappHref } from "@/lib/site";
import { longDate, partyLabel, TimePicker, WhenPicker, type Selection } from "./pickers";

type Step = 0 | 1 | 2 | 3;
type Guest = { name: string; phone: string; email: string; occasion: string; notes: string; accept: boolean };
type WaitlistDone = { position: number; time: string; date: string };

/**
 * Reserva por pasos (una o dos decisiones por pantalla, como los formularios que mejor convierten):
 * 1. día y personas · 2. hora y zona · 3. datos · 4. confirmación con calendario y WhatsApp.
 * Si no hay mesa, la lista de espera queda a un toque.
 */
export function ReservationWizard({ initialLocation }: { initialLocation?: string }) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  const { site } = useSite();
  const [options, setOptions] = useState<ReservationOptions | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(0);
  const [sel, setSel] = useState<Selection>({ location: "", partySize: 2, date: bogotaDate(), time: null, area: null });
  const [guest, setGuest] = useState<Guest>({ name: "", phone: "", email: "", occasion: "", notes: "", accept: false });
  const [done, setDone] = useState<ReservationView | null>(null);
  const [waitlist, setWaitlist] = useState<{ time: string | null } | null>(null);
  const [waitDone, setWaitDone] = useState<WaitlistDone | null>(null);
  const top = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    api<ReservationOptions>(`/reservations/options?lang=${lang}`)
      .then((o) => {
        setOptions(o);
        const loc = o.locations.find((l) => l.slug === initialLocation) ?? o.locations.find((l) => l.isMain) ?? o.locations[0];
        if (loc) setSel((s) => ({ ...s, location: loc.slug }));
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, [lang, initialLocation]);

  // Con la sesión abierta, los datos ya vienen escritos (sin pisar lo que la persona escribió).
  const { user } = useAuth();
  useEffect(() => {
    if (user) setGuest((g) => ({ ...g, name: g.name || `${user.firstName} ${user.lastName}`, email: g.email || user.email, phone: g.phone || (user.phone ?? "") }));
  }, [user]);

  const go = (s: Step) => {
    setStep(s);
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  if (loadError) return <p role="alert" className="card p-6 text-sm text-danger">{loadError}</p>;
  if (!options || !sel.location) {
    return <div className="grid gap-4 lg:grid-cols-[1fr_340px]" aria-busy="true"><div className="skeleton h-96" /><div className="skeleton hidden h-64 lg:block" /></div>;
  }
  if (!options.enabled || options.locations.length === 0) {
    return (
      <div className="card max-w-xl p-8">
        <h2 className="h-display text-2xl">{r.disabledTitle}</h2>
        <p className="mt-2 text-muted">{r.disabledLead}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a className="btn-primary" href={whatsappHref(site.whatsapp, t.whatsapp.message)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a className="btn-outline" href={telHref(site.phone)}>{t.actions.call} · {site.phone}</a>
        </div>
      </div>
    );
  }

  const loc = options.locations.find((l) => l.slug === sel.location) ?? options.locations[0];
  const areaName = sel.area ? loc.areas.find((a) => a.slug === sel.area)?.name ?? null : null;
  const labels = [r.steps.when, r.steps.time, r.steps.details, r.steps.done];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:gap-12">
      <div className="min-w-0">
        <ol className="mb-8 flex items-center gap-2 text-[12px] font-semibold sm:text-[13px]" aria-label={r.title}>
          {labels.map((label, i) => (
            <li key={label} className="flex min-w-0 items-center gap-2" aria-current={i === step ? "step" : undefined}>
              <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px]", i < step || (i === 3 && done) ? "border-ok bg-ok text-white" : i === step ? "border-primary bg-primary text-on-primary" : "border-line text-muted")}>
                {i < step || (i === 3 && done) ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} /> : i + 1}
              </span>
              <span className={cx("hidden truncate sm:inline", i === step ? "text-fg" : "text-muted")}>{label}</span>
              {i < labels.length - 1 && <span className="h-px w-4 bg-line sm:w-8" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <h2 ref={top} tabIndex={-1} className="h-display mb-6 scroll-mt-28 text-2xl outline-none sm:text-3xl">
          {waitDone ? r.waitlistDoneTitle : waitlist ? r.waitlistTitle : done ? fill(r.doneTitle, { name: done.name.split(" ")[0] }) : labels[step]}
        </h2>

        {waitDone ? (
          <WaitlistSuccess done={waitDone} onAgain={() => { setWaitDone(null); setWaitlist(null); go(0); }} />
        ) : waitlist ? (
          <WaitlistForm
            sel={sel}
            locName={loc.name}
            initialTime={waitlist.time}
            guest={guest}
            onGuest={setGuest}
            onCancel={() => setWaitlist(null)}
            onDone={(d) => { setWaitDone(d); go(step); }}
          />
        ) : done ? (
          <Success r={done} onAgain={() => { setDone(null); setSel((s) => ({ ...s, time: null })); go(0); }} />
        ) : step === 0 ? (
          <>
            <WhenPicker options={options} value={sel} onChange={setSel} />
            <div className="mt-10 flex justify-end"><button className="btn-primary btn-lg w-full sm:w-auto" onClick={() => go(1)}>{r.next}</button></div>
          </>
        ) : step === 1 ? (
          <>
            <TimePicker value={sel} onChange={setSel} onWaitlist={(time) => { setWaitlist({ time }); go(1); }} />
            <div className="mt-10 flex justify-between gap-3">
              <button className="btn-ghost" onClick={() => go(0)}>{r.back}</button>
              <button className="btn-primary btn-lg" disabled={!sel.time} onClick={() => go(2)}>{r.next}</button>
            </div>
          </>
        ) : (
          <DetailsForm sel={sel} guest={guest} onGuest={setGuest} onBack={() => go(1)} onDone={(v) => { setDone(v); go(3); }} onFull={() => { setSel((s) => ({ ...s, time: null })); go(1); }} />
        )}
      </div>

      <aside className={cx("lg:sticky lg:top-28 lg:self-start", (done || waitDone) && "hidden lg:block", step === 0 && !done && "hidden lg:block")}>
        <Summary sel={sel} locName={loc.name} address={`${loc.address}, ${loc.city}`} areaName={areaName} onEdit={!done && !waitDone && step > 0 ? (s) => { setWaitlist(null); go(s); } : undefined} />
      </aside>
    </div>
  );
}

function Summary({ sel, locName, address, areaName, onEdit }: { sel: Selection; locName: string; address: string; areaName: string | null; onEdit?: (s: Step) => void }) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  const Row = ({ icon, children, edit }: { icon: React.ReactNode; children: React.ReactNode; edit?: Step }) => (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 text-primary">{icon}</span>
      <span className="min-w-0 flex-1">{children}</span>
      {onEdit && edit !== undefined && <button type="button" className="text-[13px] font-semibold text-primary hover:underline" onClick={() => onEdit(edit)}>{r.change}</button>}
    </li>
  );
  return (
    <div className="card p-5">
      <p className="eyebrow mb-1">{r.summary}</p>
      <ul className="divide-y divide-line text-[14px]">
        <Row icon={<PinIcon className="h-[18px] w-[18px]" />} edit={0}><span className="block font-semibold">{locName}</span><span className="block text-[13px] text-muted">{address}</span></Row>
        <Row icon={<CalendarIcon className="h-[18px] w-[18px]" />} edit={0}><span className="first-letter:uppercase">{longDate(sel.date, lang)}</span></Row>
        <Row icon={<UsersIcon className="h-[18px] w-[18px]" />} edit={0}>{partyLabel(t, sel.partySize)}</Row>
        <Row icon={<ClockIcon className="h-[18px] w-[18px]" />} edit={1}>
          {sel.time ? <>{formatTime(sel.time, lang)}<span className="text-muted"> · {areaName ?? r.anyArea}</span></> : <span className="text-muted">{r.summaryEmpty}</span>}
        </Row>
      </ul>
      <p className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-muted">{r.freeNote} {r.holdNote}</p>
    </div>
  );
}

function useGuestErrors(guest: Guest, emailRequired: boolean) {
  const { t } = useI18n();
  const e = t.reservations.errors;
  const errors: Partial<Record<keyof Guest, string>> = {};
  if (guest.name.trim().length < 2) errors.name = e.name;
  if (!PHONE_RULE.test(guest.phone.trim())) errors.phone = e.phone;
  if ((emailRequired || guest.email.trim()) && !EMAIL_RULE.test(guest.email.trim())) errors.email = e.email;
  if (!guest.accept) errors.accept = e.accept;
  return errors;
}

function GuestFields({ guest, onGuest, errors, show, emailRequired, withOccasion }: { guest: Guest; onGuest: (g: Guest) => void; errors: Partial<Record<keyof Guest, string>>; show: boolean; emailRequired: boolean; withOccasion: boolean }) {
  const { t, href } = useI18n();
  const r = t.reservations;
  const set = <K extends keyof Guest>(k: K, v: Guest[K]) => onGuest({ ...guest, [k]: v });
  const err = (k: keyof Guest) => (show && errors[k] ? <p id={`err-${k}`} className="error-text">{errors[k]}</p> : null);
  const aria = (k: keyof Guest) => ({ "aria-invalid": show && Boolean(errors[k]), "aria-describedby": show && errors[k] ? `err-${k}` : undefined });
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="g-name">{r.name}</label>
        <input id="g-name" className="field" autoComplete="name" value={guest.name} onChange={(e) => set("name", e.target.value)} {...aria("name")} />
        {err("name")}
      </div>
      <div>
        <label className="label" htmlFor="g-phone">{r.phone}</label>
        <input id="g-phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" value={guest.phone} onChange={(e) => set("phone", e.target.value.replace(/[^\d+ ]/g, ""))} {...aria("phone")} />
        {err("phone") ?? <p className="mt-1 text-[12px] text-muted">{r.phoneHint}</p>}
      </div>
      <div>
        <label className="label" htmlFor="g-email">{emailRequired ? r.email : r.emailOptional}</label>
        <input id="g-email" className="field" type="email" autoComplete="email" value={guest.email} onChange={(e) => set("email", e.target.value)} {...aria("email")} />
        {err("email") ?? (emailRequired && <p className="mt-1 text-[12px] text-muted">{r.emailHint}</p>)}
      </div>
      {withOccasion && (
        <div className="sm:col-span-2">
          <p className="label">{r.occasion}</p>
          <div className="flex flex-wrap gap-2">
            {["", ...OCCASIONS].map((o) => (
              <button key={o || "none"} type="button" aria-pressed={guest.occasion === o} onClick={() => set("occasion", o)} className={cx("h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors", guest.occasion === o ? "border-fg bg-fg text-bg" : "border-line bg-surface hover:border-fg/50")}>
                {o ? r.occasions[o as keyof typeof r.occasions] : r.occasionNone}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="g-notes">{r.notes}</label>
        <textarea id="g-notes" className="field-area min-h-20" maxLength={500} placeholder={r.notesHint} value={guest.notes} onChange={(e) => set("notes", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" checked={guest.accept} onChange={(e) => set("accept", e.target.checked)} {...aria("accept")} />
          <span>{r.accept} <Link href={href("/legal/privacidad")} target="_blank" className="link-underline font-semibold">{r.privacyLink}</Link></span>
        </label>
        {err("accept")}
      </div>
    </div>
  );
}

function DetailsForm({ sel, guest, onGuest, onBack, onDone, onFull }: { sel: Selection; guest: Guest; onGuest: (g: Guest) => void; onBack: () => void; onDone: (r: ReservationView) => void; onFull: () => void }) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  const errors = useGuestErrors(guest, true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; full: boolean } | null>(null);

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setShow(true);
        if (Object.keys(errors).length) {
          document.getElementById(`g-${Object.keys(errors)[0]}`)?.focus();
          return;
        }
        setBusy(true);
        setError(null);
        try {
          const res = await api<ReservationView>("/reservations", {
            method: "POST",
            json: {
              location: sel.location, date: sel.date, time: sel.time, partySize: sel.partySize, area: sel.area,
              name: guest.name.trim(), phone: guest.phone.trim(), email: guest.email.trim(), occasion: guest.occasion || null, notes: guest.notes.trim() || null,
              locale: lang, acceptPolicy: guest.accept,
            },
          });
          onDone(res);
        } catch (err) {
          setError({ msg: errorMessage(err), full: (err as { status?: number }).status === 409 });
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && (
        <div role="alert" className="mb-6 rounded-btn border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error.msg}
          {error.full && <button type="button" className="ml-2 font-semibold underline" onClick={onFull}>{r.steps.time}</button>}
        </div>
      )}
      <GuestFields guest={guest} onGuest={onGuest} errors={errors} show={show} emailRequired withOccasion />
      <div className="mt-10 flex justify-between gap-3">
        <button type="button" className="btn-ghost" onClick={onBack}>{r.back}</button>
        <button type="submit" className="btn-primary btn-lg" disabled={busy}>{busy ? r.confirming : r.confirm}</button>
      </div>
    </form>
  );
}

function WaitlistForm({ sel, locName, initialTime, guest, onGuest, onCancel, onDone }: { sel: Selection; locName: string; initialTime: string | null; guest: Guest; onGuest: (g: Guest) => void; onCancel: () => void; onDone: (d: WaitlistDone) => void }) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  const errors = useGuestErrors(guest, false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [time, setTime] = useState(initialTime ?? "20:00");
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setShow(true);
        if (Object.keys(errors).length) return;
        setBusy(true);
        setError(null);
        try {
          const res = await api<{ position: number }>("/reservations/waitlist", {
            method: "POST",
            json: { location: sel.location, date: sel.date, time, partySize: sel.partySize, area: sel.area, name: guest.name.trim(), phone: guest.phone.trim(), email: guest.email.trim() || null, notes: guest.notes.trim() || null, locale: lang, acceptPolicy: guest.accept },
          });
          onDone({ position: res.position, time, date: sel.date });
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="mb-6 text-muted">{r.waitlistLead}</p>
      <p className="mb-6 text-sm font-semibold">{locName} · <span className="first-letter:uppercase">{longDate(sel.date, lang)}</span> · {partyLabel(t, sel.partySize)}</p>
      {error && <p role="alert" className="mb-6 rounded-btn border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
      <div className="mb-5 max-w-[12rem]">
        <label className="label" htmlFor="w-time">{r.waitlistTime}</label>
        <input id="w-time" type="time" step={1800} className="field" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <GuestFields guest={guest} onGuest={onGuest} errors={errors} show={show} emailRequired={false} withOccasion={false} />
      <div className="mt-10 flex justify-between gap-3">
        <button type="button" className="btn-ghost" onClick={onCancel}>{r.back}</button>
        <button type="submit" className="btn-primary btn-lg" disabled={busy}>{busy ? r.confirming : r.waitlistSubmit}</button>
      </div>
    </form>
  );
}

function WaitlistSuccess({ done, onAgain }: { done: WaitlistDone; onAgain: () => void }) {
  const { t, lang } = useI18n();
  const r = t.reservations;
  return (
    <div className="card p-6">
      <p className="text-lg">{fill(r.waitlistDoneLead, { position: String(done.position) })}</p>
      <p className="mt-2 text-sm text-muted"><span className="first-letter:uppercase">{longDate(done.date, lang)}</span> · {formatTime(done.time, lang)}</p>
      <button className="btn-outline btn-sm mt-6" onClick={onAgain}>{r.newReservation}</button>
    </div>
  );
}

function Success({ r: res, onAgain }: { r: ReservationView; onAgain: () => void }) {
  const { t, lang } = useI18n();
  const { site } = useSite();
  const r = t.reservations;
  const cal = {
    code: res.code,
    startsAt: res.startsAt,
    durationMin: res.durationMin,
    title: fill(r.calendarTitle, { restaurant: site.name }),
    location: `${res.location.name}, ${res.location.address}, ${res.location.city}`,
    description: fill(r.calendarDescription, { code: res.code, party: partyLabel(t, res.partySize) }),
  };
  const icsHref = `data:text/calendar;charset=utf-8,${encodeURIComponent(buildIcs(cal))}`;
  const wa = res.location.whatsapp ?? site.whatsapp;
  const manage = res.manageUrl ? new URL(res.manageUrl).pathname + new URL(res.manageUrl).search : null;
  const loc = site.locations.find((l) => l.slug === res.location.slug);

  return (
    <div className="space-y-6">
      <p className="text-muted">{fill(r.doneLead, { email: res.email })}</p>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-inverse px-6 py-5 text-on-inverse">
          <div>
            <p className="text-[12px] tracking-[0.16em] text-inverse-muted uppercase">{r.code}</p>
            <p className="h-display text-3xl tracking-wider">{res.code}</p>
          </div>
          <span className="tag bg-ok text-white"><CheckIcon className="h-3 w-3" strokeWidth={2.6} /> {r.status[res.status]}</span>
        </div>
        <dl className="grid gap-x-6 gap-y-4 p-6 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">{r.labels.date}</dt><dd className="font-semibold first-letter:uppercase">{res.dateLabel}</dd></div>
          <div><dt className="text-muted">{r.labels.time}</dt><dd className="font-semibold">{formatTime(res.time, lang)}</dd></div>
          <div><dt className="text-muted">{r.labels.party}</dt><dd className="font-semibold">{partyLabel(t, res.partySize)}</dd></div>
          {res.area && <div><dt className="text-muted">{r.labels.area}</dt><dd className="font-semibold">{res.area.name}</dd></div>}
          <div className="sm:col-span-2"><dt className="text-muted">{r.labels.location}</dt><dd className="font-semibold">{res.location.name}</dd><dd className="text-muted">{res.location.address}, {res.location.city}</dd></div>
        </dl>
        <p className="border-t border-line px-6 py-3 text-[13px] text-muted">{r.holdNote}</p>
      </div>

      <div>
        <p className="label">{r.addToCalendar}</p>
        <div className="flex flex-wrap gap-2">
          <a className="btn-outline btn-sm" href={googleCalendarUrl(cal)} target="_blank" rel="noopener noreferrer">{r.googleCalendar}</a>
          <a className="btn-outline btn-sm" href={icsHref} download={`reserva-${res.code}.ics`}>{r.icsFile}</a>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line pt-6">
        {manage && <Link className="btn-primary" href={manage}>{r.manage}</Link>}
        <a className="btn-outline" href={whatsappHref(wa, fill(r.whatsappMessage, { code: res.code, date: res.dateLabel, time: formatTime(res.time, lang) }))} target="_blank" rel="noopener noreferrer">{r.whatsappShare}</a>
        {loc && <a className="btn-ghost" href={mapsHref(loc)} target="_blank" rel="noopener noreferrer">{r.directions}</a>}
        <button className="btn-ghost" onClick={onAgain}>{r.newReservation}</button>
      </div>
    </div>
  );
}
