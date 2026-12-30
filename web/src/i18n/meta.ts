import type { Metadata } from "next";
import { site } from "@/config/site";
import { alternates } from "./alternates";
import { translate } from "./languagePath";
import type { Locale } from "./config";

type Page = { locale: Locale; path?: string; title: string; image?: string; description: string; article?: boolean };
/** Título, descripción, dirección canónica, idiomas y tarjeta para redes de una página pública. Se usa desde describe.ts. */
export function pageMeta({ locale, path = "", title, description, image = `/social/${locale}/home.png`, article = false }: Page): Metadata {
  const card = path ? `${title} · ${site.name}` : title;
  return {
    title: path ? title : { absolute: title }, description, alternates: alternates(locale, path),
    openGraph: { type: article ? "article" : "website", siteName: site.name, url: `/${locale}${translate(path, locale)}`, locale: locale === "es" ? "es_ES" : "en_US", alternateLocale: locale === "es" ? "en_US" : "es_ES", title: card, description, images: [{ url: image, width: 1200, height: 630, alt: card }] },
    twitter: { card: "summary_large_image", title: card, description, images: [image] },
  };
}
