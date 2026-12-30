import { site } from "@/config/site";
import { common, guideIds, guides } from "@/content/guides";
import { texts } from "@/i18n";
import { locales } from "@/i18n/config";
import { describe } from "@/i18n/describe";
import { routes, translate } from "@/i18n/languagePath";

export const dynamic = "force-static";
/** Resumen de la web para asistentes de IA. Sale de los mismos textos que las páginas. */
export function GET() {
  const line = (locale: "es" | "en", path: string, title: string) => `- [${title}](${site.url}/${locale}${translate(path, locale)}): ${describe(locale, path).description}`;
  const body = [
    `# ${site.name}`, `> ${texts("en").meta.description}`,
    ...locales.toReversed().flatMap((locale) => {
      const t = texts(locale);
      return [`## ${locale === "en" ? "English" : "Español"}`, [line(locale, "", site.name), line(locale, "/descargar", t.download.title), line(locale, "/help", t.help.title), line(locale, "/cambios", t.changesPage.title), line(locale, "/privacidad", t.privacyPage.title)].join("\n"), `### ${common[locale].hub}`, guideIds.map((id) => line(locale, routes[id][locale], guides[id][locale].title)).join("\n"), `### ${common[locale].faq}`, t.toys.ask.items.map(({ q, a }) => `- ${q} ${a}`).join("\n")];
    }),
  ].join("\n\n");
  return new Response(site.published ? `${body}\n` : "Not published yet.\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
