"use client";
import { motion } from "motion/react";
import { Stage } from "./Stage";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { LuArrowRight, LuChevronDown } from "react-icons/lu";
import { later, useNear } from "./useNear";
import { useOne } from "./useOne";
import type { Dictionary } from "@/i18n/es";

const Scene = later(() => import("./AskScene").then((m) => m.AskScene));

const ease = [0.2, 0.8, 0.3, 1] as const;
const fold = { in: { height: "auto", visibility: "visible", transition: { duration: 0.32, ease } }, out: { height: 0, transition: { duration: 0.2, ease }, transitionEnd: { visibility: "hidden" } } } as const;
const bubble = { in: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease, delay: 0.06 } }, out: { opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.14 } } } as const;

/** Reserva el alto de la respuesta más larga. Si la página cambia de alto al abrir una duda, Safari vuelve a la parada anterior y salta. */
function useReserve() {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = list.current; if (!node) return;
    const measure = () => {
      const answers = [...node.querySelectorAll<HTMLElement>("[id^=respuesta-]")];
      const open = answers.reduce((sum, answer) => sum + answer.getBoundingClientRect().height, 0);
      const longest = Math.max(...answers.map((answer) => { const text = answer.firstElementChild as HTMLElement; return text.offsetHeight + parseFloat(getComputedStyle(text).marginTop); }));
      node.style.minHeight = `${Math.ceil(node.lastElementChild!.getBoundingClientRect().bottom - node.getBoundingClientRect().top - open + longest)}px`;
    };
    const observer = new ResizeObserver(measure); observer.observe(node); measure();
    return () => observer.disconnect();
  }, []);
  return list;
}

/** Las dudas, como un chat con el móvil: preguntas a la derecha y respuestas en bocadillo. */
export function Ask({ t, warning, more, href }: { t: Dictionary["toys"]["ask"]; warning: string; more: string; href: string }) {
  const area = useRef<HTMLElement>(null), near = useNear(area), { want, shown, pick, left } = useOne(0), list = useReserve();
  return (
    <section ref={area} className="relative flex min-h-lvh snap-start snap-always flex-col justify-center overflow-hidden bg-[#a5233f] pt-[max(5.75rem,8svh)] pb-[calc(max(2.5rem,6svh)+var(--barra))]">
      <div className="wrap grid gap-x-[4vw] gap-y-6 lg:grid-cols-[1fr_1.15fr]">
        <div className="flex flex-col">
          <h2 className="titular max-w-[17ch]">{t.title}</h2>
          <div className="relative min-h-[19rem] flex-1 lg:min-h-[30rem]"><Stage kind="phone">{near && <Scene area={area} open={shown} />}</Stage></div>
        </div>
        <div ref={list} className="grid content-start gap-3 self-center">
          {t.items.map((item, i) => (
            <div key={item.q} data-ask={i}>
              <h3 className="flex justify-end"><button type="button" aria-expanded={want === i} aria-controls={`respuesta-${i}`} data-cuenta={want === i ? undefined : `duda-${i}`} onClick={() => pick(i)} className="press flex min-h-12 items-center gap-3 rounded-[1.5rem] rounded-br-md bg-black/25 px-5 py-2.5 text-left text-[clamp(1.125rem,1.3vw,1.375rem)] leading-snug font-semibold hover:bg-black/40 aria-expanded:bg-neon aria-expanded:text-tinta">{item.q}<LuChevronDown aria-hidden="true" className={`shrink-0 transition-transform ${want === i ? "rotate-180" : ""}`} /></button></h3>
              <motion.div id={`respuesta-${i}`} initial={false} animate={shown === i ? "in" : "out"} variants={fold} onAnimationComplete={(state) => { if (state === "out") left(); }} className="overflow-hidden">
                <motion.p variants={bubble} className="mt-2.5 w-fit max-w-[46ch] origin-bottom-left rounded-[1.5rem] rounded-bl-md bg-[#f3fff9] px-5 py-3.5 text-[clamp(1.125rem,1.25vw,1.3125rem)] leading-snug font-medium text-tinta">{item.a}</motion.p>
              </motion.div>
            </div>
          ))}
          <p className="mt-5 max-w-[62ch] text-lg leading-snug text-white/90">{warning} <Link href={href} className="inline-flex items-center gap-1.5 font-semibold text-white underline underline-offset-4 enlace">{more}<LuArrowRight aria-hidden="true" /></Link></p>
        </div>
      </div>
    </section>
  );
}
