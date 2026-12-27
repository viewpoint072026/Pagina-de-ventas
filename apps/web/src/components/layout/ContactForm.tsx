"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "../store/auth";

const SUBJECTS = ["Estado de mi pedido", "Cambios y devoluciones", "Pagos", "Tallas y productos", "Ventas corporativas", "Otro"];

export function ContactForm() {
  const { user } = useAuth();
  const order = useSearchParams().get("pedido") ?? "";
  const [f, setF] = useState({ name: user ? `${user.firstName} ${user.lastName}` : "", email: user?.email ?? "", phone: "", subject: order ? SUBJECTS[0] : "", orderNumber: order, message: "" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  if (state === "done")
    return (
      <div className="border border-line bg-white p-10 text-center">
        <p className="text-xl font-semibold">Mensaje enviado</p>
        <p className="mt-2 text-sm text-mute">Gracias, {f.name.split(" ")[0]}. Te responderemos a {f.email}.</p>
      </div>
    );

  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        if (f.name.trim().length < 2) return setError("Escribe tu nombre");
        if (!/^\S+@\S+\.\S+$/.test(f.email)) return setError("Escribe un correo válido");
        if (!f.subject) return setError("Elige un asunto");
        if (f.message.trim().length < 10) return setError("El mensaje debe tener al menos 10 caracteres");
        setState("sending");
        try {
          await api("/contact", { method: "POST", json: { ...f, phone: f.phone ? f.phone.replace(/[\s-]/g, "") : undefined, orderNumber: f.orderNumber || undefined } });
          setState("done");
        } catch (err) {
          setError(errorMessage(err));
          setState("idle");
        }
      }}
    >
      <div><label className="label" htmlFor="ct-name">Nombre</label><input id="ct-name" className="field" value={f.name} onChange={set("name")} maxLength={80} /></div>
      <div><label className="label" htmlFor="ct-email">Correo</label><input id="ct-email" type="email" className="field" value={f.email} onChange={set("email")} /></div>
      <div><label className="label" htmlFor="ct-phone">Celular (opcional)</label><input id="ct-phone" type="tel" className="field" value={f.phone} onChange={set("phone")} /></div>
      <div><label className="label" htmlFor="ct-order">N.º de pedido (opcional)</label><input id="ct-order" className="field" value={f.orderNumber} onChange={set("orderNumber")} maxLength={40} /></div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="ct-subject">Asunto</label>
        <select id="ct-subject" className="field" value={f.subject} onChange={set("subject")}>
          <option value="">Selecciona…</option>
          {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2"><label className="label" htmlFor="ct-msg">Mensaje</label><textarea id="ct-msg" className="field-area min-h-40" value={f.message} onChange={set("message")} maxLength={3000} /></div>
      {error && <p className="text-sm text-sale sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2"><button disabled={state === "sending"} className="btn-primary">{state === "sending" ? "Enviando…" : "Enviar mensaje"}</button></div>
    </form>
  );
}
