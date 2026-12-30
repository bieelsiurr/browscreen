import type { Metadata } from "next";
import { FaWindows } from "react-icons/fa6";
import { SiteData } from "@/components/SiteData";
import { ShareLink } from "@/components/ShareLink";
import { Turn } from "@/components/ui/Turn";
import { ButtonLink } from "@/components/ui/Button";
import { Ask } from "@/features/toys/Ask";
import { House } from "@/features/toys/House";
import { Intro } from "@/features/toys/Intro";
import { Pager } from "@/features/toys/Pager";
import { Pile } from "@/features/toys/Pile";
import { Steps } from "@/features/toys/Steps";
import { getText } from "@/i18n";
import { metaOf } from "@/i18n/describe";
import { href } from "@/i18n/languagePath";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "");

export default async function Home({ params }: Props) {
  const { t, locale } = await getText(params), download = href(locale, `/descargar`);
  // Encima de una escena que se arrastra, solo los botones reciben el puntero.
  const start = (place: string) => <><ButtonLink href={download} data-cuenta={`descargar-${place}`} className="pointer-events-auto pointer-coarse:hidden"><FaWindows aria-hidden="true" />{t.hero.download}</ButtonLink><ShareLink t={t.hero} /></>;
  return (
    <Turn><div>
      <Pager />
      <SiteData locale={locale} description={t.meta.description} />
      <Intro t={t.toys.intro} screens={t.demo.screens}><div className="mt-[clamp(1.25rem,2vw,2.25rem)] flex flex-wrap gap-3 *:shrink-0 min-[1200px]:flex-nowrap">{start("portada")}<ButtonLink data-cuenta="como-funciona" href="#como" look="dark" className="pointer-events-auto portrait:hidden">{t.toys.intro.how}</ButtonLink></div></Intro>
      <Steps t={t.toys.steps} />
      <House t={t.toys.house} uses={t.uses} />
      <Ask t={t.toys.ask} warning={t.privacy.warning} more={t.privacy.more} href={href(locale, `/privacidad`)} />
      <Pile t={t.toys.pile}><div className="mt-[clamp(1.25rem,2vw,2.25rem)]">{start("final")}</div></Pile>
    </div></Turn>
  );
}
