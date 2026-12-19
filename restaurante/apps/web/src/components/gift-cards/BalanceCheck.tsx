"use client";

import { useState } from "react";
import { fill } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { api, errorMessage } from "@/lib/api";
import { eventDate } from "@/lib/events";
import { formatCop } from "@/lib/format";
import { FormError } from "@/components/events/ui";

type Balance = { code: string; balance: number; initialAmount: number; status: "ACTIVE" | "REDEEMED"; expired: boolean; expiresAt: string | null; recipientName: string };

/** Consulta pública de saldo con el código de la tarjeta. */
export function BalanceCheck() {
  const { lang, t } = useI18n();
  const b = t.giftCards.balance;
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Balance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const date = (iso: string | null) => (iso ? eventDate(iso, lang, { day: "numeric", month: "long", year: "numeric" }) : "");

  return (
    <div id="saldo" className="card scroll-mt-28 p-6 sm:p-8">
      <h2 className="h-display text-2xl">{b.title}</h2>
      <p className="mt-1 text-sm text-muted">{b.text}</p>
      <form
        className="mt-5 flex flex-col gap-3 sm:flex-row"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          setResult(null);
          try {
            setResult(await api<Balance>(`/gift-cards/balance?code=${encodeURIComponent(code)}`));
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="gc-code" className="sr-only">{b.code}</label>
        <input id="gc-code" required minLength={8} autoComplete="off" spellCheck={false} placeholder={b.placeholder} className="field font-mono uppercase tracking-wider sm:flex-1" value={code} onChange={(e) => setCode(e.target.value)} />
        <button type="submit" disabled={busy} className="btn-outline">{busy ? b.checking : b.submit}</button>
      </form>
      <div aria-live="polite" className="mt-4">
        <FormError message={error} />
        {result && (
          <div className="rounded-btn bg-surface-2/70 p-5">
            <p className="text-[12px] text-muted">{b.available} · {result.code}</p>
            <p className="h-display mt-1 text-4xl">{formatCop(result.balance)}</p>
            <p className="mt-1 text-sm text-muted">{fill(b.of, { amount: formatCop(result.initialAmount) })}</p>
            <p className="mt-3 text-sm">
              {result.expired ? <span className="text-danger">{fill(b.expired, { date: date(result.expiresAt) })}</span> : result.status === "REDEEMED" ? b.redeemed : fill(b.expires, { date: date(result.expiresAt) })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
