import type { Metadata } from "next";
import { JsonLd, trail } from "@/components/JsonLd";
import { common } from "@/content/guides";
import { PageShell } from "@/components/PageShell";
import { getText } from "@/i18n";
import { metaOf } from "@/i18n/describe";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "/cambios");

export default async function ChangesPage({ params }: Props) {
  const { t, locale } = await getText(params);
  return (
    <PageShell title={t.changesPage.title} intro={t.changesPage.intro} tone="red" guest={{ kind: "tablet", line: t.toys.guests.changes }}>
      <JsonLd graph={[trail(locale, [[common[locale].home, ""], [t.changesPage.title, "/cambios"]])]} />
      {t.changesPage.items.map((item) => <section key={item.version} className="grid gap-x-10 gap-y-3 border-t border-white/12 py-7 md:grid-cols-[1fr_2fr]"><h2 className="text-3xl text-neon">{item.version}</h2><ul className="grid gap-2 text-lg">{item.changes.map((change) => <li key={change}>{change}</li>)}</ul></section>)}
    </PageShell>
  );
}
