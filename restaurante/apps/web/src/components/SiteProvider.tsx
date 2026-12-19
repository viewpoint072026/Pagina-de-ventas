"use client";

import { createContext, useContext } from "react";
import { mainLocation, type SiteData, type SiteLocation } from "@/lib/site";

const SiteContext = createContext<{ site: SiteData; location: SiteLocation } | null>(null);

/** Da a los componentes de cliente la configuración del restaurante (nombre, contacto, tema, horario). */
export function SiteProvider({ site, children }: { site: SiteData; children: React.ReactNode }) {
  return <SiteContext.Provider value={{ site, location: mainLocation(site) }}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite debe usarse dentro de <SiteProvider>");
  return ctx;
}
