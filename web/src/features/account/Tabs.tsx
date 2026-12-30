"use client";
import { animate, motion, useMotionValue, useReducedMotion, type PanInfo } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LuChartColumn, LuLogOut, LuUser } from "react-icons/lu";
import { Dialog } from "@/components/ui/Dialog";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/es";
import { signOut } from "./actions";
import { control } from "./controls";
import { href, languagePath } from "@/i18n/languagePath";

const item = "press relative inline-flex min-h-11 items-center gap-2 rounded-full px-4.5 font-semibold select-none max-sm:px-3 max-sm:text-[0.9375rem] max-sm:[&_svg]:hidden";
const slide = { type: "tween", duration: 0.38, ease: [0.3, 0, 0.15, 1] } as const;

/** Botones de la cuenta. La marca se desliza hasta la página elegida y también se puede arrastrar. */
export function Tabs({ t, locale, admin }: { t: Dictionary["account"]; locale: Locale; admin: boolean }) {
  // Con la dirección de este idioma, venga como venga: en el servidor puede llegar la carpeta.
  const path = languagePath(usePathname(), locale), router = useRouter(), calm = useReducedMotion();
  const tabs = [
    { href: href(locale, `/cuenta`), label: t.nav, icon: LuUser },
    ...(admin ? [{ href: "/es/admin", label: t.admin, icon: LuChartColumn }] : []),
  ];
  const here = tabs.findIndex((tab) => tab.href === path || (tab.href.endsWith("/admin") && path.startsWith(`${tab.href}/`)));
  // La marca sale en cuanto se pulsa, sin esperar a que cargue la página.
  const [wanted, setWanted] = useState<{ from: string; to: number } | null>(null), [leaving, setLeaving] = useState(false);
  if (wanted && wanted.from !== path) setWanted(null);
  const on = wanted?.from === path ? wanted.to : here;

  const box = useRef<HTMLElement>(null), x = useMotionValue(0), width = useMotionValue(0), placed = useRef(false), start = useRef<number | null>(null), over = useRef(on);
  const links = () => [...(box.current?.querySelectorAll<HTMLElement>("a") ?? [])];
  const settle = (to: number, jump = false) => {
    const node = links()[to]; if (!node) return;
    if (jump || calm) { x.jump(node.offsetLeft); width.jump(node.offsetWidth); } else { animate(x, node.offsetLeft, slide); animate(width, node.offsetWidth, slide); }
  };
  const latest = useRef(() => {});
  useEffect(() => { latest.current = () => settle(on, true); });
  useEffect(() => { over.current = on; settle(on, !placed.current); placed.current = true; }, [on]); // eslint-disable-line react-hooks/exhaustive-deps -- solo al cambiar de botón
  useEffect(() => { let first = true; const watch = new ResizeObserver(() => { if (first) first = false; else latest.current(); }); watch.observe(box.current!); return () => watch.disconnect(); }, []);

  const pan = (_: unknown, { offset }: PanInfo) => {
    if (start.current === null) return;
    const all = links(), last = all.at(-1)!; x.set(Math.min(Math.max(0, start.current + offset.x), last.offsetLeft + last.offsetWidth - width.get()));
    const middle = x.get() + width.get() / 2, near = all.reduce((best, node, i) => (Math.abs(node.offsetLeft + node.offsetWidth / 2 - middle) < Math.abs(all[best].offsetLeft + all[best].offsetWidth / 2 - middle) ? i : best), 0);
    if (near !== over.current) { over.current = near; animate(width, all[near].offsetWidth, slide); }
  };
  const drop = () => {
    const to = over.current; setTimeout(() => { start.current = null; }); // El clic que llega al soltar no cuenta.
    settle(to); if (to !== here) { setWanted({ from: path, to }); router.push(tabs[to].href); }
  };
  return (
    <div data-tabs className="mx-auto mb-10 flex w-max max-w-[calc(100%-1.5rem)] rounded-full border border-white/10 bg-panel p-1.5">
      <motion.nav ref={box} aria-label={t.nav} onPanStart={() => { if (on >= 0) { x.stop(); width.stop(); start.current = x.get(); } }} onPan={pan} onPanEnd={drop}
        onClickCapture={(event) => { if (start.current !== null) { event.preventDefault(); event.stopPropagation(); } }} className="relative isolate flex touch-pan-y">
        {on >= 0 && <motion.span aria-hidden="true" data-marca style={{ x, width }} className="absolute inset-y-0 left-0 -z-10 rounded-full bg-abeto" />}
        {tabs.map(({ href, label, icon: Icon }, i) => (
          <Link key={href} href={href} draggable={false} prefetch={href.endsWith("/admin") ? false : true} aria-current={i === here ? "page" : undefined} onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) setWanted({ from: path, to: i }); }}
            className={`${item} ${i === on ? "text-menta" : "text-gris hover:text-white"}`}><Icon aria-hidden="true" />{label}</Link>
        ))}
      </motion.nav>
      <button type="button" aria-haspopup="dialog" onClick={() => setLeaving(true)} className={`${item} text-gris hover:text-white`}><LuLogOut aria-hidden="true" />{t.signOut}</button>
      <Dialog open={leaving} close={() => setLeaving(false)} title={t.leaveTitle} text={t.leaveText}>
        <button type="button" onClick={() => setLeaving(false)} className={control("soft", "rounded-full!")}>{t.stay}</button>
        <form action={signOut} className="grid"><input type="hidden" name="locale" value={locale} /><button className={control("main", "rounded-full!")}>{t.signOut}</button></form>
      </Dialog>
    </div>
  );
}
