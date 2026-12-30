import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Frame, Notice, Panel } from "@/features/account/Frame";
import { SignIn } from "@/features/account/SignIn";
import { features } from "@/config/features";
import { getText } from "@/i18n";
import { getViewer, safeBack } from "@/server/auth/viewer";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await getText(params)).t.login.title }; }

export default async function SignInPage({ params, searchParams }: Props) {
  const { t, locale } = await getText(params), query = await searchParams, back = safeBack(query.volver, locale);
  if (await getViewer()) redirect(back);
  return (
    <Frame title={t.login.title} intro={features.signup ? t.login.intro : t.login.closed} guest={{ kind: "pc", line: t.toys.guests.login }}>
      {query.error && <Notice bad>{t.login.badLink}</Notice>}
      {query.aviso === "borrada" && <Notice>{t.account.removed}</Notice>}
      <Panel><SignIn t={t.login} back={back} /></Panel>
    </Frame>
  );
}
