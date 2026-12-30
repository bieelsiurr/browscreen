import Image from "next/image";
import Link from "next/link";
import { LuArrowUp } from "react-icons/lu";
import { Rise } from "@/components/ui/Rise";
import { site } from "@/config/site";
import { common } from "@/content/guides";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/es";
import { routes, href } from "@/i18n/languagePath";
import { LanguageMenu } from "./LanguageMenu";

export function Footer({ t, nav, locale, account }: { t: Dictionary["footer"]; nav: Dictionary["nav"]; locale: Locale; account?: string }) {
  const home = `/${locale}`, c = common[locale];
  const columns = [
    { title: t.product, links: [[`${home}#como`, nav.how], [`${home}#usos`, nav.uses], [href(locale, `/descargar`), nav.download], [href(locale, `/cambios`), t.changes]] },
    { title: c.hub, links: [...(["compare", "tv", "tablet", "phone", "wireless", "extend"] as const).map((id) => [`${home}${routes[id][locale]}`, t.guides[id]]), [`${home}${routes.hub[locale]}`, c.all]] },
    { title: t.support, links: [[href(locale, `/help`), t.help], [href(locale, `/help#no-abre`), t.connect], [href(locale, `/help#sonido`), t.sound], [href(locale, `/help#desinstalar`), t.uninstall], ...(account ? [[href(locale, `/cuenta`), account]] : [])] },
    { title: t.legalTitle, links: [[href(locale, `/privacidad`), t.privacy], [href(locale, `/condiciones`), t.terms], [href(locale, `/legal`), t.legal], ...(site.source ? [[site.source, t.source]] : [])] },
  ];
  const pill = "press inline-flex min-h-11 items-center gap-2 rounded-full border border-white/12 bg-white/6 px-4 font-semibold text-white hover:bg-white/14";
  return (
    <footer className="relative bg-[#080b0a]">
      {/* Última parada de la portada: desde lo alto de Pile hasta el final. Tiene su mismo alto. Ver globals.css. */}
      <span data-cierre aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 hidden snap-start snap-always" />
      {/* Recorta aquí y no en el pie: lo que sobresalga alarga la página más allá de la última parada, y rebota. */}
      <div className="overflow-hidden pt-[clamp(3.5rem,6.3vw,7.5rem)]">
      <div className="wrap">
        <div className="grid grid-cols-2 gap-x-8 gap-y-12 lg:grid-cols-[1.6fr_1fr_1.35fr_1.15fr_.9fr]">
          <div className="max-lg:col-span-2">
            <Link href={home} className="inline-flex items-center gap-3 text-2xl font-bold tracking-tight"><Image src="/brand/marca.svg" alt="" width={42} height={42} />browscreen</Link>
            <p className="mt-4 max-w-[34ch] text-lg text-suave">{t.text}</p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="mb-3 text-base font-bold tracking-tight text-white">{column.title}</h2>
              <ul>{column.links.map(([href, label]) => <li key={href}><Link href={href} prefetch={/\/(cuenta|account)$/.test(href) ? false : undefined} className="flex min-h-11 items-center font-medium text-suave enlace">{label}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="mt-[clamp(2.5rem,4.5vw,5rem)] flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-white/12 pt-6 text-[0.9375rem] text-suave">
          <p>© 2026 Browscreen. {t.notice}</p>
          <div className="flex gap-3">
            <LanguageMenu locale={locale} label={nav.language} className="redondo size-11 text-lg text-white" up />
            <a data-cuenta="arriba" href="#top" className={pill}>{t.top}<LuArrowUp aria-hidden="true" /></a>
          </div>
        </div>
      </div>
      {/* Nombre gigante, cortado por el borde inferior. */}
      <Rise className="mt-[clamp(1.25rem,2.7vw,3.5rem)] h-[13.4vw] overflow-hidden">
        <p aria-hidden="true" className="bg-linear-to-b from-neon to-[#00a565] bg-clip-text text-center text-[17vw] leading-[1.05] font-black tracking-[-.05em] whitespace-nowrap text-transparent select-none">browscreen</p>
      </Rise>
      </div>
    </footer>
  );
}
