import { NextResponse, type NextRequest } from "next/server";
import { isReserved, validName } from "@/config/names";
import { isLocale, preferredLocale } from "@/i18n/config";
import { languagePath, translate } from "@/i18n/languagePath";

/** Añade el idioma a las rutas que no lo llevan, como /help, que abre la aplicación. */
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const first = url.pathname.split("/")[1];
  if (isLocale(first)) {
    // Una página con el nombre del otro idioma, o con el de su carpeta, lleva a la suya.
    const right = languagePath(url.pathname, first);
    if (right !== url.pathname) {
      url.pathname = right;
      return NextResponse.redirect(url, 308);
    }
    // Cada nombre público tiene su carpeta, como (site)/download, que reutiliza la página de descargar.
    // Sin reescrituras: el navegador tomaría /es/aviso-legal por una guía al cargarla por adelantado.
    return NextResponse.next();
  }
  // browscreen.app/nombre, el enlace personalizado.
  const name = first.toLowerCase();
  if (url.pathname === `/${first}` && validName(name) && !isReserved(name)) {
    url.pathname = `/api/enlace/${name}`;
    return NextResponse.rewrite(url);
  }
  const locale = preferredLocale(request.headers.get("accept-language"));
  url.pathname = `/${locale}${url.pathname === "/" ? "" : translate(url.pathname, locale)}`;
  const response = NextResponse.redirect(url);
  response.headers.set("Vary", "Accept-Language");
  return response;
}

// Quedan fuera los recursos y /api, reservado para la aplicación y las estadísticas.
export const config = { matcher: ["/((?!_next|api/|.*\\..*).*)"] };
