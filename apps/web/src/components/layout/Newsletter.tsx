"use client";

import { useId, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useToast } from "../store/toast";
import { ArrowRight } from "../icons";

export function NewsletterForm({ dark }: { dark?: boolean }) {
  // Puede aparecer dos veces en la misma página (sección y pie): cada campo necesita su propio id.
  const inputId = useId();
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  return state === "done" ? (
    <p className={dark ? "text-sm text-steel-300" : "text-sm"}>Gracias. Te escribiremos solo cuando valga la pena.</p>
  ) : (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Escribe un correo válido");
        setState("sending");
        try {
          await api("/newsletter", { method: "POST", json: { email } });
          setState("done");
          notify("Suscripción confirmada", { tone: "success" });
        } catch (err) {
          setState("idle");
          setError(errorMessage(err));
        }
      }}
    >
      <div className={`flex border-b ${dark ? "border-steel-500 focus-within:border-paper" : "border-ink"} transition-colors`}>
        <label htmlFor={inputId} className="sr-only">
          Correo electrónico
        </label>
        <input
          id={inputId}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tu@correo.com"
          className={`h-12 flex-1 bg-transparent text-sm outline-none ${dark ? "text-paper placeholder:text-steel-500" : "placeholder:text-steel-500"}`}
        />
        <button disabled={state === "sending"} className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]" aria-label="Suscribirme">
          {state === "sending" ? "Enviando" : "Suscribirme"} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
      <p className={`mt-3 text-[11px] ${dark ? "text-steel-500" : "text-mute"}`}>Al suscribirte aceptas nuestra política de privacidad. Puedes darte de baja cuando quieras.</p>
    </form>
  );
}
