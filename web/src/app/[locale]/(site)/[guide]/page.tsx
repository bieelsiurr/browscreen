import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LuArrowRight } from "react-icons/lu";
import { Demo } from "@/components/Demo";
import { Diagram } from "@/components/GuideSteps";
import { JsonLd, questions, trail, url } from "@/components/JsonLd";
import { PageShell } from "@/components/PageShell";
import { ButtonLink } from "@/components/ui/Button";
import { site } from "@/config/site";
import { Digits, Place } from "@/features/toys/Digits";
import { common, guideIds, guides, helpTopic, reviewed } from "@/content/guides";
import { getText } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { routes, type GuideId, href } from "@/i18n/languagePath";
import { metaOf } from "@/i18n/describe";

type Params = { locale: string; guide: string };
type Props = { params: Promise<Params> };
const card = (locale: Locale, id: GuideId) => `/social/${locale}/${id}.png`;
const all = Object.keys(routes) as GuideId[];
export const generateStaticParams = ({ params: { locale } }: { params: { locale: string } }) => (isLocale(locale) ? all.map((id) => ({ guide: routes[id][locale].slice(1) })) : []);

async function find(params: Promise<Params>) {
  const { guide } = await params, { t, locale } = await getText(params);
  const id = all.find((item) => routes[item][locale] === `/${guide}`) ?? notFound();
  return { t, locale, id };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await find(params), path = routes[id][locale];
  return metaOf(locale, path, id !== "hub");
}

/** Guías para quien busca cómo usar una pantalla. Los textos están en content/guides.ts. */
export default async function GuidePage({ params }: Props) {
  const { t, locale, id } = await find(params), c = common[locale], hub = routes.hub[locale];
  if (id === "hub") return (
    <PageShell title={c.hub} intro={c.hubText} tone="blue" guest={{ kind: "tablet", line: c.hubLine }}>
      <JsonLd graph={[trail(locale, [[c.home, ""], [c.hub, hub]]), { "@type": "CollectionPage", name: c.hubSearch, description: c.hubText, url: url(locale, hub), inLanguage: locale, hasPart: guideIds.map((item) => ({ "@type": "Article", headline: guides[item][locale].title, url: url(locale, routes[item][locale]) })) }]} />
      <Guides ids={guideIds} locale={locale} />
    </PageShell>
  );
  const guide = guides[id], g = guide[locale], path = routes[id][locale], brand = { "@type": "Organization", "@id": `${site.url}/#marca`, name: site.name, url: site.url, logo: `${site.url}/brand/icono-512.png` };
  return (
    <PageShell title={g.title} intro={g.intro} tone={guide.tone} guest={{ kind: guide.toy, line: g.line }}>
      <JsonLd graph={[
        trail(locale, [[c.home, ""], [c.hub, hub], [g.title, path]]),
        { "@type": "Article", headline: g.title, description: g.description, url: url(locale, path), mainEntityOfPage: url(locale, path), inLanguage: locale, datePublished: "2026-12-26", dateModified: reviewed, image: `${site.url}${card(locale, id)}`, author: brand, publisher: brand, isPartOf: { "@id": `${site.url}/#web` }, about: { "@id": `${site.url}/#app` } },
        questions(locale, g.faq),
      ]} />
      <nav aria-label={c.hub} className="mb-[clamp(2rem,3.5vw,4rem)] flex flex-wrap items-center gap-x-2 text-suave"><Link href={`/${locale}`} className="enlace flex min-h-11 items-center">{c.home}</Link><span aria-hidden="true">/</span><Link href={`/${locale}${hub}`} className="enlace flex min-h-11 items-center">{c.hub}</Link></nav>
      <section><h2 className="text-4xl">{c.steps}</h2>
        <Digits><ol role="list" className="mt-7 grid gap-x-[4vw] gap-y-7 md:grid-cols-3">{g.steps.map(([title, text], i) => <li key={title}><Diagram id={id} step={i} label={title} /><Place n={i + 1} /><h3 className="mt-1 text-2xl"><span className="sr-only">{i + 1}. </span><span data-titulo>{title}</span></h3><p className="mt-2 max-w-[46ch] text-lg text-suave">{text}</p></li>)}</ol></Digits>
      </section>
      {id === "tv" && <Demo t={t.video} className="mt-[clamp(3rem,5vw,6rem)]" />}
      <div className="mt-[clamp(3rem,5vw,6rem)]">{g.sections.map((section) => <section key={section.title} className="grid gap-x-16 gap-y-3 border-t border-white/12 py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><h2 className="text-[1.75rem]">{section.title}</h2><div>{section.text.map((text) => <p key={text} className="mt-3 max-w-[65ch] text-lg text-suave first:mt-0">{text}</p>)}</div></section>)}
        <section className="grid gap-x-16 gap-y-6 border-t border-white/12 py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><h2 className="text-[1.75rem]">{c.faq}</h2><div className="grid gap-7">{g.faq.map((item) => <div key={item.q}><h3 className="text-xl">{item.q}</h3><p className="mt-2 max-w-[65ch] text-lg text-suave">{item.a}</p></div>)}</div></section>
      </div>
      <section className="border-t border-white/12 py-[clamp(2.5rem,4vw,4.5rem)]"><h2 className="text-4xl">{c.start}</h2><p className="mt-3 max-w-[60ch] text-lg text-suave">{c.startText}</p><div className="mt-7 flex flex-wrap gap-3"><ButtonLink data-cuenta={`guia-${id}`} href={href(locale, `/descargar`)}>{t.nav.download}</ButtonLink><ButtonLink href={href(locale, `/help#${helpTopic[id]}`)} data-cuenta="ayuda-guia" look="ghost">{t.help.items.find(item => item.id === helpTopic[id])?.q}</ButtonLink></div></section>
      <section className="border-t border-white/12 pt-9"><h2 className="mb-4 text-[1.75rem]">{c.related}</h2><Guides ids={guide.related} locale={locale} /></section>
    </PageShell>
  );
}

const Guides = ({ ids, locale }: { ids: Exclude<GuideId, "hub">[]; locale: Locale }) => (
  <ul>{ids.map((id) => (
    <li key={id} className="border-t border-white/12 first:border-0"><Link href={`/${locale}${routes[id][locale]}`} className="enlace flex items-center justify-between gap-6 py-6">
      <span><strong className="block text-2xl font-semibold tracking-tight">{guides[id][locale].title}</strong><span className="mt-1 block max-w-[75ch] text-lg text-suave">{guides[id][locale].intro}</span></span><LuArrowRight aria-hidden="true" className="size-6 shrink-0 text-neon" />
    </Link></li>
  ))}</ul>
);
