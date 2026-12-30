import { routes } from "@/i18n/languagePath";

/** Páginas públicas que no son guías, sin el idioma delante, con la fecha de su última revisión. Van al sitemap. pruebas/web.mjs comprueba que no falta ninguna. */
export const mainPages = {
  "": "2026-12-27", "/descargar": "2026-12-27", "/help": "2026-12-27", "/cambios": "2026-12-27",
  "/privacidad": "2026-12-27", "/condiciones": "2026-12-27", "/legal": "2026-12-27",
} as const;
export type MainPage = keyof typeof mainPages;
/** Todas, con la dirección en español. */
export const publicPages: string[] = [...Object.keys(mainPages), ...Object.values(routes).map((route) => route.es)];
