"use client";

import { useState } from "react";
import { cx } from "@/lib/format";

/** Botón de acción destructiva en dos pasos (sin ventanas emergentes): «Eliminar» → «¿Seguro? Sí, eliminar». */
export function ConfirmButton({ onConfirm, label = "Eliminar", confirmLabel = "Sí, eliminar", className }: { onConfirm: () => void | Promise<void>; label?: string; confirmLabel?: string; className?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={cx("btn-ghost btn-sm text-danger", className)}>
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" onClick={async () => { await onConfirm(); setAsking(false); }} className="btn-sm btn bg-danger text-white hover:opacity-90">
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="btn-ghost btn-sm">Cancelar</button>
    </span>
  );
}

/** Sube una imagen al almacenamiento de la API y devuelve su URL pública. */
export async function uploadImage(file: File, kind: "galeria" | "equipo"): Promise<string> {
  const { api } = await import("@/lib/api");
  const body = new FormData();
  body.append("file", file);
  const r = await api<{ url: string }>(`/admin/uploads?kind=${kind}`, { method: "POST", body });
  return r.url;
}
