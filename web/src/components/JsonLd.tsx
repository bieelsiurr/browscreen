import { site } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { translate } from "@/i18n/languagePath";

export const url = (locale: Locale, path = "") => `${site.url}/${locale}${translate(path, locale)}`;
/** Datos para buscadores. Solo describen lo que se lee en la página. */
export const JsonLd = ({ graph }: { graph: object[] }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }} />;
export const trail = (locale: Locale, steps: [name: string, path: string][]) => ({ "@type": "BreadcrumbList", itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: url(locale, path) })) });
export const questions = (locale: Locale, items: { q: string; a: string | string[] }[]) => ({ "@type": "FAQPage", inLanguage: locale, mainEntity: items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: [a].flat().join(" ") } })) });
