import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { Sections } from "@/components/Sections";
import { features } from "@/config/features";
import { site } from "@/config/site";
import { getText } from "@/i18n";
import { metaOf } from "@/i18n/describe";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "/condiciones");

export default async function TermsPage({ params }: Props) {
  const { t } = await getText(params), p = t.termsPage;
  // Sin el código público no se habla de su licencia.
  const [first, ...others] = p.sections, use = site.source ? { ...first, text: [first.text[0], `${p.open} ${site.source}`] } : first;
  const sections = [use, ...others, ...(features.accounts ? [p.accounts] : []), ...p.end];
  return (
    <PageShell title={p.title} intro={site.termsApproved ? p.updated : p.draft} tone="blue" guest={{ kind: "phone", line: t.toys.guests.terms }}>
      <Sections label={t.onThisPage} sections={sections} />
    </PageShell>
  );
}
