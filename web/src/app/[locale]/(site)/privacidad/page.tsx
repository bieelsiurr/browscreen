import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { Sections } from "@/components/Sections";
import { features } from "@/config/features";
import { site } from "@/config/site";
import { getText } from "@/i18n";
import { metaOf } from "@/i18n/describe";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "/privacidad");

export default async function PrivacyPage({ params }: Props) {
  const { t, locale } = await getText(params), p = t.privacyPage;
  const rights = { title: p.rights.title, text: [...p.rights.text, `${p.rights.write} ${site.owner.email || site.contact[locale]}.`, p.rights.claim] };
  const sections = [...p.sections, ...(features.data ? [p.stats] : []), ...(features.accounts ? [p.reports, p.accounts] : []), ...(features.accounts && !features.local ? [p.email] : []), ...(features.licenses ? [p.licenses] : []), ...(features.accounts ? [p.who, p.why, p.keep, p.cookies, rights] : [])];
  return (
    <PageShell title={t.privacyPage.title} intro={site.published ? p.updated : p.draft} tone="blue" guest={{ kind: "tablet", line: t.toys.guests.privacy }}>
      <Sections label={t.onThisPage} sections={sections} />
    </PageShell>
  );
}
