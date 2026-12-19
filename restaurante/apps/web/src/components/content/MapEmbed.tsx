import { osmEmbed } from "@/lib/content";
import { mapsHref, type SiteLocation } from "@/lib/site";
import { cx } from "@/lib/format";
import { PinIcon } from "../icons";

/**
 * Mapa de la sede con OpenStreetMap (no necesita llave de API). Se carga en diferido para no frenar
 * la página. Si la sede no tiene coordenadas, se muestra un enlace al buscador del mapa.
 */
export function MapEmbed({ location, title, openLabel, className }: { location: SiteLocation; title: string; openLabel: string; className?: string }) {
  const hasPoint = location.latitude != null && location.longitude != null;
  return (
    <div className={cx("relative overflow-hidden rounded-card border border-line bg-surface-2", className)}>
      {hasPoint ? (
        <iframe title={title} src={osmEmbed(location.latitude!, location.longitude!)} loading="lazy" referrerPolicy="no-referrer" className="h-full min-h-72 w-full border-0" />
      ) : (
        <div className="grid h-full min-h-72 place-items-center text-muted">
          <PinIcon className="h-10 w-10" />
        </div>
      )}
      <a href={mapsHref(location)} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm absolute right-3 bottom-3 shadow-lg">
        <PinIcon className="h-4 w-4" /> {openLabel}
      </a>
    </div>
  );
}
