import type { Metadata } from "next";
import Image from "next/image";
import { FaWindows } from "react-icons/fa6";
import { LuCheck, LuClock, LuMousePointerClick } from "react-icons/lu";
import { Demo } from "@/components/Demo";
import { ShareLink } from "@/components/ShareLink";
import { JsonLd, trail } from "@/components/JsonLd";
import { PageShell } from "@/components/PageShell";
import { app } from "@/components/SiteData";
import { common } from "@/content/guides";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { site } from "@/config/site";
import { Install } from "@/features/install/Install";
import { getText } from "@/i18n";
import { releaseReady } from "@/server/release";
import { metaOf } from "@/i18n/describe";
import enPanel from "../../../../../marketing/prensa/en-app.png";
import esPanel from "../../../../../marketing/prensa/es-app.png";
import { href } from "@/i18n/languagePath";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => metaOf((await getText(params)).locale, "/descargar");

export default async function DownloadPage({ params }: Props) {
  const { t, locale } = await getText(params);
  const c = common[locale], d = t.download, i = t.install, { release } = site, open = releaseReady();
  return (
    <PageShell title={d.title} intro={d.intro} tone="green" guest={{ kind: "pc", line: t.toys.guests.download }} extra={<>
      <div className="mt-7 flex flex-wrap gap-3">
        {open && <a download href="/api/descarga" data-cuenta="descargar-instalador" className={buttonClass("neon")}><FaWindows aria-hidden="true" />{t.hero.download}</a>}
        <ButtonLink href="#instalar" data-cuenta="ensayo-boton" look={open ? "dark" : "neon"}><LuMousePointerClick aria-hidden="true" />{d.rehearse}</ButtonLink>
        <span className="contents pointer-fine:hidden"><ShareLink t={t.hero} /></span>
      </div>
      <p className="mt-5 flex items-center gap-2 text-white/90">{!open && <LuClock aria-hidden="true" className="shrink-0" />}{[!open && d.soon, `${d.version} ${release.version}`, release.sizeMb && `${release.sizeMb} MB`].filter(Boolean).join(" · ")}</p>
      {open && release.sha256 && <p className="mt-3 max-w-[60ch] text-sm text-white/80">{d.hash} <code className="break-all">{release.sha256}</code></p>}
    </>}>
      <JsonLd graph={[trail(locale, [[c.home, ""], [t.nav.download, "/descargar"]]), app(locale, t.pages.download)]} />
      <section id="instalar">
        <div className="mb-10 grid gap-x-[clamp(2.5rem,5vw,7rem)] gap-y-8 lg:grid-cols-[5fr_7fr]">
          <div><h2 className="text-4xl">{i.title}</h2><p className="mt-3 text-lg text-suave">{i.intro}</p></div>
          <div><h2 className="text-2xl">{d.needs}</h2><ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2">{d.requirements.map((item) => <li key={item} className="flex gap-2.5 text-lg text-suave"><LuCheck aria-hidden="true" className="mt-1 shrink-0 text-neon" />{item}</li>)}</ul></div>
        </div>
        <Install t={i} file={`Browscreen-${release.version}-win-x64-Setup.exe`} />
        <div className="mt-12 grid gap-x-[clamp(2.5rem,5vw,7rem)] gap-y-3 border-t border-white/15 pt-8 lg:grid-cols-[5fr_7fr]"><h2 className="text-2xl">{i.why}</h2><div className="grid max-w-[65ch] gap-3 text-lg text-suave">{i.whyText.map((text) => <p key={text}>{text}</p>)}<ButtonLink data-cuenta="ayuda-descarga" href={href(locale, `/help`)} look="ghost" className="mt-3 justify-self-start">{d.help}</ButtonLink></div></div>
      </section>
      <Demo t={t.video} className="mt-[clamp(4.5rem,8vw,9rem)]" />
      <section className="mt-[clamp(4.5rem,8vw,9rem)]">
        <h2 className="text-4xl">{i.inside}</h2><p className="mt-3 mb-9 max-w-[65ch] text-lg text-suave">{i.insideText}</p>
        {/* La hace pruebas/prensa-app.mjs con la interfaz real y datos inventados. */}
        <Image src={locale === "es" ? esPanel : enPanel} alt={i.insideAlt} sizes="(min-width: 1250px) 1200px, 94vw" className="mx-auto w-full max-w-[1200px] rounded-[clamp(0.75rem,2vw,1.75rem)] shadow-2xl shadow-black/40" />
      </section>
    </PageShell>
  );
}
