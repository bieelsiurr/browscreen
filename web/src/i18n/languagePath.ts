import type { Locale } from "./config";

/** Páginas con dirección propia en cada idioma. El resto se llama igual en los dos. */
export const routes = {
  connection: { es: "/tele-no-abre-la-pagina", en: "/tv-page-wont-load" },
  delay: { es: "/sonido-con-retraso", en: "/audio-out-of-sync" },
  monitor: { es: "/windows-no-detecta-monitor", en: "/windows-missing-monitor" },
  miracast: { es: "/miracast-no-funciona", en: "/miracast-not-working" },
  compare: { es: "/hdmi-miracast-o-chromecast", en: "/hdmi-vs-miracast-vs-chromecast" },
  third: { es: "/tercer-monitor-portatil", en: "/third-monitor-for-laptop" },
  hub: { es: "/guias", en: "/guides" },
  tv: { es: "/tele-como-segundo-monitor", en: "/tv-as-second-monitor" },
  tablet: { es: "/tablet-como-segundo-monitor", en: "/tablet-as-second-monitor" },
  phone: { es: "/movil-como-segunda-pantalla", en: "/phone-as-second-screen" },
  laptop: { es: "/portatil-como-segundo-monitor", en: "/laptop-as-second-monitor" },
  wireless: { es: "/segundo-monitor-inalambrico", en: "/wireless-second-monitor" },
  extend: { es: "/extender-o-duplicar-pantalla", en: "/extend-or-duplicate-screen" },
  sound: { es: "/sonido-del-pc-en-la-tele", en: "/pc-sound-on-tv" },
} as const satisfies Record<string, Record<Locale, string>>;
export type GuideId = keyof typeof routes;

/** Páginas que no son guías. La clave es su carpeta en src/app; cada idioma enseña su dirección y el proxy la sirve desde la carpeta.
 * Las direcciones viejas, que son las carpetas, redirigen a las nuevas: la aplicación instalada abre /es/cuenta, /en/activar o /help. */
export const pages = {
  "/descargar": { es: "/descargar", en: "/download" },
  "/cambios": { es: "/cambios", en: "/changes" },
  "/privacidad": { es: "/privacidad", en: "/privacy" },
  "/condiciones": { es: "/condiciones", en: "/terms" },
  "/legal": { es: "/aviso-legal", en: "/legal" },
  "/help": { es: "/ayuda", en: "/help" },
  "/help/test": { es: "/ayuda/probar", en: "/help/test" },
  "/entrar": { es: "/entrar", en: "/sign-in" },
  "/entrar/codigo": { es: "/entrar/codigo", en: "/sign-in/code" },
  "/entrar/confirmar": { es: "/entrar/confirmar", en: "/sign-in/confirm" },
  "/cuenta": { es: "/cuenta", en: "/account" },
  "/cuenta/correo": { es: "/cuenta/correo", en: "/account/email" },
  "/activar": { es: "/activar", en: "/activate" },
} as const satisfies Record<string, Record<Locale, string>>;
const pageList = Object.entries(pages) as [string, Record<Locale, string>][];

/** Nombres que alguien escribiría a mano y páginas retiradas: las aplicaciones anteriores a la 0.4.37 abren Facturación. Llevan a la página de verdad. */
const aliases: Record<string, string> = { "/descarga": "/descargar", "/cuenta/facturacion": "/cuenta", "/account/billing": "/cuenta" };

/** Carpeta de una dirección, en cualquier idioma. Lo que no está en la tabla se queda igual. */
export const inner = (path: string): string => pageList.find(([key, names]) => key === path || names.es === path || names.en === path)?.[0] ?? aliases[path] ?? path;

/** Dirección, sin el idioma delante, de la misma página en otro idioma. Acepta carpetas, direcciones de cualquier idioma y guías. */
export const translate = (path: string, locale: Locale): string => {
  const guide = Object.values(routes).find((route) => route.es === path || route.en === path);
  if (guide) return guide[locale];
  const key = inner(path);
  return (pages as Record<string, Record<Locale, string>>)[key]?.[locale] ?? key;
};

/** Enlace a una página, con el idioma delante y su dirección en ese idioma. Admite ?consulta y #apartado. */
export function href(locale: Locale, path = "") {
  const cut = path.search(/[?#]/), page = cut < 0 ? path : path.slice(0, cut);
  return `/${locale}${translate(page, locale)}${cut < 0 ? "" : path.slice(cut)}`;
}

/** Nombre fijo de una página para las estadísticas: la carpeta, o la guía en español. */
export const pageKey = (path: string) => Object.values(routes).find((route) => route.es === path || route.en === path)?.es ?? inner(path);

/** Solo cambia el idioma. Las invitaciones y el acceso necesitan la consulta original. */
export function languagePath(path: string, locale: Locale, search = "", hash = "") {
  const change = (value: string) => value.replace(/^\/(es|en)(?=\/|$|\?)/, "/" + locale);
  const target = `/${locale}${translate(change(path).slice(3), locale)}`;
  if (inner(target.slice(3)).startsWith("/entrar")) {
    const params = new URLSearchParams(search), back = params.get("volver");
    if (back && /^\/(es|en)(\/|$|\?)/.test(back)) {
      const [page, query] = back.split("?"), moved = languagePath(page, locale) + (query ? `?${query}` : "");
      if (moved !== back) { params.set("volver", moved); search = "?" + params.toString(); }
    }
  }
  return target + search + hash;
}
