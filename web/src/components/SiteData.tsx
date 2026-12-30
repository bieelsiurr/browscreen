import { site } from "@/config/site";
import { guideIds, guides } from "@/content/guides";
import type { Locale } from "@/i18n/config";
import { JsonLd } from "./JsonLd";
import { href } from "@/i18n/languagePath";

const id = (name: string) => `${site.url}/#${name}`;
/** La aplicación, para la portada y Descargar. Sin precios ni valoraciones: no se inventa nada. */
export const app = (locale: Locale, description: string) => ({
  "@type": "SoftwareApplication", "@id": id("app"), name: site.name, url: `${site.url}/${locale}`, description, inLanguage: ["es", "en"], operatingSystem: "Windows 10, Windows 11", applicationCategory: "UtilitiesApplication", softwareVersion: site.release.version,
  image: `${site.url}/social/${locale}/home.png`, publisher: { "@id": id("marca") }, softwareHelp: { "@type": "CreativeWork", url: `${site.url}${href(locale, "/help")}` }, releaseNotes: `${site.url}${href(locale, "/cambios")}`,
  featureList: guideIds.filter((item) => ["tv", "tablet", "phone", "laptop", "wireless", "sound"].includes(item)).map((item) => guides[item][locale].title),
  ...(site.release.url && { downloadUrl: `${site.url}${href(locale, "/descargar")}` }),
});
/** Datos para buscadores, en la portada: marca, web y aplicación. */
export function SiteData({ locale, description }: { locale: Locale; description: string }) {
  return <JsonLd graph={[
    { "@type": "Organization", "@id": id("marca"), name: site.name, url: site.url, logo: { "@type": "ImageObject", url: `${site.url}/brand/icono-512.png`, width: 512, height: 512 }, ...(site.published && site.owner.email && { email: site.owner.email }) },
    { "@type": "WebSite", "@id": id("web"), name: site.name, alternateName: "browscreen.app", url: site.url, inLanguage: ["es", "en"], publisher: { "@id": id("marca") } },
    app(locale, description),
  ]} />;
}
