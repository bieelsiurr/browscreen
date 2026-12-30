"use client";
import { animate, motion, useMotionTemplate, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LuMenu, LuUser, LuX } from "react-icons/lu";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/es";
import { useDismiss } from "./ui/useDismiss";
import { LanguageMenu } from "./LanguageMenu";
import { href } from "@/i18n/languagePath";

/** Arriba ocupa todo el ancho. Al bajar se encoge en una barra flotante centrada. */
export function Header({ t, locale, account }: { t: Dictionary["nav"]; locale: Locale; account?: string }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useDismiss(menu, open, setOpen);
  const home = `/${locale}`;
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const [floating, setFloating] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setFloating(y > 24));

  const p = useMotionValue(0);
  useEffect(() => {
    const move = animate(p, floating ? 1 : 0, { duration: reduced ? 0 : 0.45, ease: [0.3, 0, 0.2, 1] });
    return () => move.stop();
  }, [floating, p, reduced]);
  const rest = useTransform(p, (value) => 1 - value);
  const width = useMotionTemplate`calc(var(--ancho) * ${rest} + var(--barra) * ${p})`;
  const paddingInline = useMotionTemplate`calc(var(--lado) * ${p})`;
  const y = useTransform(p, [0, 1], [8, 12]);

  const link = "font-semibold text-[0.9375rem] enlace max-md:hidden";
  const round = "redondo size-11 text-lg md:size-9 md:text-base";
  return (
    <header className="pointer-events-none select-none fixed inset-x-0 top-0 z-30">
      <motion.nav aria-label={t.main} data-floating={floating} style={{ width, paddingInline, y }}
        className="pointer-events-auto relative mx-auto flex items-center gap-x-3 md:gap-x-6 py-2 [--ancho:min(1760px,100%-2*clamp(1.125rem,3.6vw,5rem))] [--barra:min(52rem,100%-1.5rem)] [--lado:16px]">
        <motion.span aria-hidden="true" style={{ opacity: p }} className="absolute inset-0 -z-10 rounded-full border border-white/12 bg-[#101415]/80 shadow-[0_12px_40px_#0008] backdrop-blur-xl" />
        <Link href={home} className="gtransition mr-auto -ml-2 flex items-center gap-2.5 rounded-full py-1 pr-4 pl-2 text-[1.3125rem] font-bold tracking-tight hover:bg-white/10 active:scale-90 active:bg-white/20" aria-label={`Browscreen, ${t.home}`}>
          <Image src="/brand/marca.svg" alt="" width={36} height={36} priority /><span className="max-[380px]:hidden">browscreen</span>
        </Link>
        <Link className={link} href={`${home}#como`}>{t.how}</Link><Link className={link} href={`${home}#usos`}>{t.uses}</Link><Link className={link} href={href(locale, `/help`)}>{t.help}</Link>
        <div className="flex items-center gap-2.5">
          <LanguageMenu locale={locale} label={t.language} className={round} />
          {account && <Link data-cuenta="cuenta" href={href(locale, `/cuenta`)} prefetch={false} aria-label={account} title={account} className={`${round} max-md:hidden`}><LuUser aria-hidden="true" /></Link>}
          <Link data-cuenta="descargar-cabecera" href={href(locale, `/descargar`)} className="flex min-h-9 items-center rounded-full bg-white px-5 font-bold text-black dtransition hover:scale-105 active:opacity-80 max-md:hidden">{t.download}</Link>
          <div ref={menu} className="md:hidden">
            <button type="button" className={round} aria-expanded={open} aria-controls="mobile-nav" aria-label={t.menu} onClick={() => setOpen(!open)}>
              {open ? <LuX aria-hidden /> : <LuMenu aria-hidden />}
            </button>
            <div id="mobile-nav" hidden={!open} className="absolute right-0 top-full mt-2 max-h-[70svh] w-60 overflow-auto rounded-2xl border border-white/15 bg-[#101415] p-3 shadow-xl">
              {[[t.how, "#como"], [t.uses, "#usos"], [t.help, "/help"], ...(account ? [[account, "/cuenta"]] : []), [t.download, "/descargar"]].map(([label, path]) =>
                <Link key={path} data-cuenta={{ "/descargar": "descargar-menu", "/cuenta": "cuenta" }[path]} href={href(locale, path)} prefetch={false} onClick={() => setOpen(false)} className="enlace flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-white/10 last:text-neon">{label}</Link>)}
            </div>
          </div>
        </div>
      </motion.nav>
    </header>
  );
}
