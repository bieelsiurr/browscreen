"use client";
import { Stage } from "./Stage";
import { useRef, useState } from "react";
import { Bubble } from "./Bubble";
import { Stops } from "./Stops";
import { later, useNear } from "./useNear";
import { tallFor, useStops } from "./useStops";
import type { Dictionary } from "@/i18n/es";

const Scene = later(() => import("./StepsScene").then((m) => m.StepsScene));

/** Conectar, en tres pasos. Se queda fija y el scroll pasa de paso en paso, como en House. */
export function Steps({ t }: { t: Dictionary["toys"]["steps"] }) {
  const area = useRef<HTMLElement>(null), near = useNear(area), bubble = useRef<HTMLDivElement>(null), [step, setStep] = useState(0), pick = useStops(area, t.items.length, setStep);
  return (
    <section id="como" ref={area} style={tallFor(t.items.length)} className="relative snap-start snap-always bg-[#1f0d5e] tall:h-(--alto)">
      <Stops count={t.items.length} />
      <div className="flex min-h-lvh flex-col [justify-content:safe_center] overflow-hidden pt-[max(5.75rem,8svh)] pb-[max(2.5rem,6svh)] tall:sticky tall:top-0 tall:h-lvh"><div className="wrap">
        <h2 className="titular text-center">{t.title}</h2>
        <div className="relative mt-[clamp(.5rem,1.5svh,1.5rem)] h-[clamp(12.5rem,min(26vw,42svh),32rem)] max-md:h-[calc(15rem-var(--barra)/2)]">
          <div className="absolute inset-y-0 left-1/2 w-screen -translate-x-1/2"><Stage kind={step === 0 ? "pc" : step === 1 ? "tv" : "tablet"}>{near && <Scene area={area} step={step} setStep={pick} bubble={bubble} />}{near && <Bubble ref={bubble} text={t.items[step].line} />}</Stage></div>
        </div>
        <ol className="grid gap-x-[3vw] gap-y-1 md:grid-cols-3">
          {t.items.map((item, i) => (
            <li key={item.title}>
              <button type="button" aria-pressed={i === step} onClick={() => pick(i)} className="press grid w-full rounded-3xl px-5 py-[clamp(.5rem,1.6svh,1rem)] text-center transition-colors aria-pressed:bg-white/12 max-md:grid-cols-[auto_1fr] max-md:gap-x-4 max-md:text-left">
                <span aria-hidden="true" className="row-span-2 text-[clamp(1.5rem,min(2.1vw,4svh),2.5rem)] leading-tight font-semibold text-neon">{i + 1}</span>
                <span className="text-[clamp(1.375rem,min(1.6vw,3.2svh),1.875rem)] leading-tight font-semibold tracking-[-.02em]">{item.title}</span>
                <span className="mt-1.5 text-lg leading-snug text-balance text-white/85">{item.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </div></div>
    </section>
  );
}
