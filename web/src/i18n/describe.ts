import type { MainPage } from "@/config/pages";
import { common, guideIds, guides } from "@/content/guides";
import { texts } from "@/i18n";
import type { Locale } from "./config";
import { inner, routes } from "./languagePath";
import { pageMeta } from "./meta";

/** Título y descripción para buscadores de cada página pública, en un solo sitio. `path` va sin el idioma y en el idioma de la página. */
export function describe(locale: Locale, path: string) {
  const t = texts(locale), p = t.pages, social = (id: string) => `/social/${locale}/${id}.png`;
  const main: Record<MainPage, { title: string; description: string; image?: string }> = {
    "": t.meta,
    "/descargar": { title: p.downloadTitle, description: p.download, image: social("descargar") },
    "/help": { title: p.helpTitle, description: p.help, image: social("help") },
    "/cambios": { title: p.changesTitle, description: p.changes, image: social("cambios") },
    "/privacidad": { title: t.privacyPage.title, description: p.privacy },
    "/condiciones": { title: t.termsPage.title, description: p.terms },
    "/legal": { title: t.legalPage.title, description: p.legal },
  };
  const page = inner(path);
  if (page in main) return main[page as MainPage];
  if (path === routes.hub[locale]) return { title: common[locale].hubSearch, description: common[locale].hubText, image: social("hub") };
  const id = guideIds.find((item) => routes[item][locale] === path);
  if (!id) throw new Error(`Página sin describir: ${path}`);
  return { title: guides[id][locale].search, description: guides[id][locale].description, image: social(id) };
}
/** Metadatos de una página pública. Todas deben usarlo. */
export const metaOf = (locale: Locale, path: string, article = false) => pageMeta({ locale, path, article, ...describe(locale, path) });
