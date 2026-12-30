"use client";
import { AnimatePresence, motion } from "motion/react";
import type { Ref } from "react";
import { LuMonitor, LuSmartphone, LuTablet, LuTv } from "react-icons/lu";
import { kinds, type Kind, type Show } from "./show";

/** Lo que dice un muñeco. La posición la pone Voice. Sin aria-live: cambia solo y taparía la lectura. Cada botón anuncia su propio estado. */
export function Bubble({ ref, text, className = "" }: { ref: Ref<HTMLDivElement>; text: string; className?: string }) {
  return (
    <div ref={ref} data-bubble className="pointer-events-none absolute top-0 left-0 z-10 w-max max-w-[min(17rem,72vw)]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p key={text} initial={{ opacity: 0, scale: 0.86, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }} style={{ transformOrigin: "50% 100%" }}
          className={`relative rounded-[1.25rem] bg-[#f3fff9] px-4 py-2.5 text-center text-[1.125rem] leading-snug font-semibold text-balance text-[#062a2b] shadow-[0_10px_30px_#0004] after:absolute after:top-full after:left-1/2 after:-mt-2 after:size-4 after:translate-x-[calc(-50%+var(--tail,0px))] after:rotate-45 after:rounded-[0.2rem] after:bg-[#f3fff9] ${className}`}>{text}</motion.p>
      </AnimatePresence>
    </div>
  );
}

const icons = { pc: LuMonitor, tv: LuTv, tablet: LuTablet, phone: LuSmartphone };
/** Los mismos envíos con botones, para teclado y pantallas pequeñas. */
export function Remote({ show, names, label, hint }: { show: Show; names: Record<Kind, string>; label: string; hint: string }) {
  return (
    <div className="absolute right-[max(1.125rem,3.6vw)] bottom-[calc(max(env(safe-area-inset-bottom),clamp(1rem,3.4svh,2.25rem))+var(--barra))] z-10 flex items-center gap-5 portrait:inset-x-4 portrait:justify-center">
      <p className="font-medium text-white/85 max-xl:hidden">{hint}</p>
      <div role="group" aria-label={label} className="flex max-w-full gap-1 rounded-full bg-black/30 p-1.5 backdrop-blur-md">
        {kinds.map((kind) => { const Icon = icons[kind]; return <button key={kind} type="button" data-screen={kind} aria-pressed={show.at === kind} onClick={() => show.send(kind)} className="press flex min-h-11 items-center gap-2 rounded-full px-[clamp(.5rem,3vw,1rem)] font-semibold hover:bg-white/12 aria-pressed:bg-white aria-pressed:text-tinta"><Icon aria-hidden="true" className="max-sm:hidden" />{names[kind]}</button>; })}
      </div>
    </div>
  );
}
