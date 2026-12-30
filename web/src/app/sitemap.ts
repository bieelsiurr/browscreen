import { readdirSync } from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { alternates } from "@/i18n/alternates";
import { mainPages, type MainPage } from "@/config/pages";
import { reviewed } from "@/content/guides";
import { describe } from "@/i18n/describe";
import { locales } from "@/i18n/config";
import { inner, routes, translate } from "@/i18n/languagePath";

/* Se hace al compilar y lee las carpetas de (site): una página pública nueva entra sola. Las rutas con corchetes no cuentan: las guías salen de su lista.
   Las carpetas con el nombre en el otro idioma, como download, son la misma página y cuentan una vez. */
function pages(folder: string, route = ""): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((item) => {
    if (item.isFile()) return item.name === "page.tsx" ? [route] : [];
    if (/^[[_@]/.test(item.name)) return [];
    return pages(path.join(folder, item.name), item.name.startsWith("(") ? route : `${route}/${item.name}`);
  });
}

export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (languages: Record<string, string>) => Object.fromEntries(Object.entries(languages).map(([key, url]) => [key, new URL(url, site.url).href]));
  const picture = (locale: (typeof locales)[number], page: string) => [new URL(describe(locale, page).image ?? `/social/${locale}/home.png`, site.url).href];
  const guides = Object.values(routes).flatMap((route) => locales.map((locale) => ({ url: `${site.url}/${locale}${route[locale]}`, lastModified: reviewed, images: picture(locale, route[locale]), alternates: { languages: absolute(alternates(locale, route[locale]).languages) } })));
  return [...[...new Set(pages(path.join(/* turbopackIgnore: true */ process.cwd(), "src/app/[locale]/(site)")).map(inner))].sort()
    .flatMap((page) => locales.map((locale) => ({ url: `${site.url}/${locale}${translate(page, locale)}`, lastModified: mainPages[page as MainPage], images: picture(locale, page), alternates: { languages: absolute(alternates(locale, page).languages) } }))), ...guides];
}
