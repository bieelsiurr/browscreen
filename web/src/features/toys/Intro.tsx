"use client";
import { AnimatePresence, motion } from "motion/react";
import { Stage } from "./Stage";
import { useRef, type ReactNode } from "react";
import { Remote } from "./Bubble";
import { useShow, type Kind } from "./show";
import { later, useNear } from "./useNear";
import type { Dictionary } from "@/i18n/es";

const load = () => import("./IntroScene").then((m) => m.IntroScene), Scene = later(load);
// La escena se pide en cuanto llega el código, sin esperar a que la página despierte ni a saber si hay gráfica.
if (typeof window !== "undefined") load().catch(() => {});
export const tones: Record<Kind, string> = { tv: "#3b1c9c", tablet: "#a5233f", phone: "#0b4fa8", pc: "#0a6a4e" };
const loop: Kind[] = ["tablet", "phone", "pc", "tv"];

/** Portada. Hablan de una en una, y la página toma el color de quien habla. */
export function Intro({ t, screens, children }: { t: Dictionary["toys"]["intro"]; screens: Dictionary["demo"]["screens"]; children: ReactNode }) {
  const area = useRef<HTMLElement>(null), show = useShow("tv", loop), near = useNear(area);
  return (
    <section ref={area} data-portada className="relative h-lvh snap-start snap-always min-h-[36rem] portrait:min-h-[44rem] overflow-hidden transition-colors duration-700" style={{ background: tones[show.at] }}>
      <Stage kind={show.at} layout="intro">{near && <Scene area={area} show={show} tones={tones} />}</Stage>
      <div className="pointer-events-none absolute z-10 flex flex-col landscape:inset-y-0 landscape:left-[max(1.125rem,3.6vw)] landscape:w-[min(42rem,34vw)] landscape:justify-center portrait:inset-x-[1.125rem] portrait:top-[max(5.5rem,env(safe-area-inset-top))]">
        <h1 className="sr-only">{t.title}</h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={show.at} data-voice={show.at} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10, transition: { duration: 0.16 } }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.3, 1] }}>
            <p className="titular portrait:text-[clamp(2rem,7.8vw,3.5rem)]">{t.voices[show.at].title}</p>
            <p className="mt-[clamp(.75rem,1.4vw,1.5rem)] max-w-[34ch] text-[clamp(1.125rem,1.35vw,1.5rem)] leading-snug text-balance text-white/90">{t.voices[show.at].text}</p>
          </motion.div>
        </AnimatePresence>
        {children}
      </div>
      <Remote show={show} names={screens} label={t.label} hint={t.hint} />
    </section>
  );
}
