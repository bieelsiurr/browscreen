import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LuArrowRight } from "react-icons/lu";
import { control } from "@/features/account/controls";
import { Frame, Panel } from "@/features/account/Frame";
import { getText } from "@/i18n";
import { safeBack } from "@/server/auth/viewer";
import { href } from "@/i18n/languagePath";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await getText(params)).t.login.confirmTitle }; }

export default async function ConfirmPage({ params, searchParams }: Props) {
  const { t, locale } = await getText(params), query = await searchParams, token = query.token;
  if (typeof token !== "string" || !/^[A-Za-z]{32}$/.test(token)) redirect(href(locale, `/entrar?error=enlace`));
  const verify = `/api/auth/magic-link/verify?${new URLSearchParams({ token, callbackURL: safeBack(query.volver, locale), errorCallbackURL: href(locale, `/entrar`) })}`;
  // Enlace normal y no Link: abrirlo gasta el código, así que no debe precargarse.
  return <Frame title={t.login.confirmTitle} intro={t.login.confirm} guest={{ kind: "pc", line: t.toys.guests.welcome }}><Panel><a href={verify} className={control("main", "w-full")}>{t.login.enter}<LuArrowRight aria-hidden="true" /></a></Panel></Frame>;
}
