import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CodeForm } from "@/features/account/CodeForm";
import { Frame, Panel } from "@/features/account/Frame";
import { getText } from "@/i18n";
import { getViewer, safeBack } from "@/server/auth/viewer";
import { href } from "@/i18n/languagePath";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await getText(params)).t.twoStep.askTitle }; }

export default async function CodePage({ params, searchParams }: Props) {
  const { t, locale } = await getText(params), back = safeBack((await searchParams).volver, locale);
  if (await getViewer()) redirect(back);
  return <Frame title={t.twoStep.askTitle} intro={t.twoStep.askText} guest={{ kind: "phone", line: t.toys.guests.code }}><Panel><CodeForm t={t.twoStep} back={back} restart={href(locale, `/entrar?${new URLSearchParams({ volver: back })}`)} /></Panel></Frame>;
}
