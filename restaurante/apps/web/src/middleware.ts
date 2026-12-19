import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "./i18n/config";
import { localizePath, parsePublicPath } from "./i18n/routes";

/**
 * Idiomas en la URL:
 * - Español sin prefijo: /reservas → se reescribe a la carpeta interna /es/reservas.
 * - Inglés con /en y segmentos traducidos: /en/reservations → /en/reservas.
 * - /es/... redirige a la versión sin prefijo y /en/reservas a /en/reservations (una sola URL por página).
 * - Si el visitante eligió inglés con el botón (cookie), las URL en español lo llevan a su versión en inglés.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === "/es" || pathname.startsWith("/es/")) {
    return redirect(req, (pathname.slice(3) || "/") + search);
  }

  const { locale, internalPath } = parsePublicPath(pathname);
  const canonical = localizePath(internalPath, locale);
  if (locale === "en" && canonical !== pathname) return redirect(req, canonical + search);

  if (locale === "es" && req.cookies.get(LOCALE_COOKIE)?.value === "en") {
    return redirect(req, localizePath(internalPath, "en") + search, 307);
  }

  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${internalPath === "/" ? "" : internalPath}`;
  return NextResponse.rewrite(url);
}

function redirect(req: NextRequest, to: string, status = 308) {
  return NextResponse.redirect(new URL(to, req.url), status);
}

export const config = {
  // Todo menos archivos internos de Next, la API de Next, el panel (/admin, solo en español y sin
  // prefijo de idioma) y archivos con extensión (robots.txt, imágenes…).
  matcher: ["/((?!_next/|api/|admin(?:/|$)|.*\\.[\\w]+$).*)"],
};
