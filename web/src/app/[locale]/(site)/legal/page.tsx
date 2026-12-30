import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { site } from "@/config/site";
import { getText } from "@/i18n";
import { metaOf } from "@/i18n/describe";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "/legal");

export default async function LegalPage({ params }: Props) {
  const { t, locale } = await getText(params);
  const { name, address, email } = site.owner, l = t.legalPage, mail = site.contact[locale];
  return (
    <PageShell title={l.title} tone="blue" guest={{ kind: "pc", line: t.toys.guests.legal }}>
      {name && address && email
        ? <dl className="grid gap-5 text-lg">{[[l.owner, name], [l.address, address], [l.email, email]].map(([term, value]) => <div key={term}><dt className="text-suave">{term}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
        : <><p className="max-w-[60ch] text-lg">{l.pending}</p><p className="mt-4 text-lg">{l.write} <a className="enlace font-semibold text-neon" href={`mailto:${mail}`}>{mail}</a>.</p></>}
    </PageShell>
  );
}
