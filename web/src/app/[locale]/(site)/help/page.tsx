import type { Metadata } from "next";
import Link from "next/link";
import { common, guides, guideIds, helpTopic } from "@/content/guides";
import { routes } from "@/i18n/languagePath";
import { HelpTools } from "@/components/HelpTools";
import { HelpNav } from "@/components/HelpNav";
import { JsonLd, questions, trail } from "@/components/JsonLd";
import { PageShell } from "@/components/PageShell";
import { site } from "@/config/site";
import { getText } from "@/i18n";
import { metaOf } from "@/i18n/describe";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "/help");

/** La app abre browscreen.app/help. No cambies esta ruta. */
export default async function HelpPage({ params }: Props) {
  const { t, locale } = await getText(params);
  return (
    <PageShell title={t.help.title} intro={t.help.intro} guest={{ kind: "phone", line: t.toys.guests.help }}>
      <JsonLd graph={[trail(locale, [[common[locale].home, ""], [t.nav.help, "/help"]]), questions(locale, t.help.items)]} />
      <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(16.25rem,1fr)_minmax(0,2fr)]">
        <HelpNav label={t.help.topics} items={t.help.items.map(({ id, q }) => ({ id, q }))} />
        <div><HelpTools locale={locale} />{t.help.items.map((item) => <section key={item.id} id={item.id} className="border-t border-white/12 py-8 first:border-0 first:pt-0 lg:last-of-type:min-h-[45svh]"><h2 className="apartado text-[1.75rem]">{item.q}</h2>{item.a.map((text) => <p key={text} className="mt-3 max-w-[65ch] text-lg text-suave">{text}</p>)}{guideIds.filter(id => helpTopic[id] === item.id).map(id => <Link key={id} className="enlace mt-3 block w-fit font-semibold text-neon" href={`/${locale}${routes[id][locale]}`}>{guides[id][locale].title} →</Link>)}</section>)}<p className="border-t border-white/12 pt-8 text-lg text-suave">{t.help.contact} <a className="enlace font-semibold text-neon" href={`mailto:${site.contact[locale]}`}>{site.contact[locale]}</a>.</p></div>
      </div>
    </PageShell>
  );
}
