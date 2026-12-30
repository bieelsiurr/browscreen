"use client";
import { Stage } from "./Stage";
import { useRef, type ReactNode } from "react";
import { later, useNear } from "./useNear";
import type { Dictionary } from "@/i18n/es";

const Scene = later(() => import("./PileScene").then((m) => m.PileScene));

/** Cierre. Caen todas, se agarran, se lanzan y protestan. */
export function Pile({ t, children }: { t: Dictionary["toys"]["pile"]; children: ReactNode }) {
  const area = useRef<HTMLElement>(null), near = useNear(area), play = useNear(area, "-25%");
  return (
    <section ref={area} className="relative h-lvh min-h-[36rem] overflow-hidden bg-[#0835a0]">
      <Stage kind="tv" layout="pile">{near && <Scene area={area} t={t} play={play} />}</Stage>
      <div className="pointer-events-none absolute inset-x-[1.125rem] top-[max(5.75rem,11svh)] z-10 flex flex-col items-center text-center">
        <h2 className="titular max-w-[18ch]">{t.title}</h2>
        <p className="mt-[clamp(.75rem,1.2vw,1.25rem)] max-w-[44ch] text-[clamp(1.125rem,1.35vw,1.5rem)] leading-snug text-balance text-white/90">{t.text}</p>
        {children}
      </div>
    </section>
  );
}
