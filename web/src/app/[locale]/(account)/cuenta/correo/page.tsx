import type { Metadata } from "next";
import Link from "next/link";
import { control } from "@/features/account/controls";
import { EmailConfirm } from "@/features/account/EmailChange";
import { Frame, Panel } from "@/features/account/Frame";
import { getText } from "@/i18n";
import { findChange } from "@/server/auth/changeEmail";
import { href } from "@/i18n/languagePath";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await getText(params)).t.email.title }; }

/** Aquí llevan los dos enlaces del cambio de correo. Vale sin sesión, para poder abrirlos en el móvil. */
export default async function EmailPage({ params, searchParams }: Props) {
  const { t, locale } = await getText(params), e = t.email, token = (await searchParams).t, change = typeof token === "string" ? await findChange(token) : null;
  if (!change) return <Frame title={e.expiredTitle} intro={e.expired}><Link href={href(locale, `/cuenta`)} className={control("main", "w-full")}>{e.back}</Link></Frame>;
  return (
    <Frame title={e.title} intro={change.step === "old" ? e.askOld : e.askNew}>
      <Panel><p className="mb-6 text-center text-xl font-semibold break-all">{change.to}</p><EmailConfirm t={e} locale={locale} token={token as string} button={change.step === "old" ? e.allow : e.finish} openLink={t.login.openLink} /></Panel>
    </Frame>
  );
}
