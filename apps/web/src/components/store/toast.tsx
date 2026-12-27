"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { cx } from "@/lib/format";

type Toast = { id: number; message: string; tone: "default" | "success" | "error"; action?: { label: string; href: string } };
type Ctx = { notify: (message: string, opts?: { tone?: Toast["tone"]; action?: Toast["action"] }) => void };

const ToastCtx = createContext<Ctx>({ notify: () => {} });
export const useToast = () => useContext(ToastCtx);

/** Notificaciones visuales breves (agregado al carrito, errores, confirmaciones). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback<Ctx["notify"]>((message, opts) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, message, tone: opts?.tone ?? "default", action: opts?.action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const value = useMemo(() => ({ notify }), [notify]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:pr-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              "pointer-events-auto flex w-full max-w-sm items-center justify-between gap-4 px-5 py-4 text-sm shadow-2xl animate-fade-up",
              t.tone === "error" ? "bg-sale text-white" : "bg-ink text-paper",
            )}
          >
            <span className="flex items-center gap-2.5">
              {t.tone === "success" && <span className="inline-block h-1.5 w-1.5 rounded-full bg-chrome" />}
              {t.message}
            </span>
            {t.action && (
              <a href={t.action.href} className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.16em] underline underline-offset-4">
                {t.action.label}
              </a>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
