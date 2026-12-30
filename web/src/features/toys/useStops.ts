import { useMotionValueEvent, useScroll } from "motion/react";
import { useRef, type RefObject } from "react";

/** Alto de una sección que se queda fija mientras el scroll recorre sus paradas. */
export const tallFor = (count: number) => ({ "--alto": `calc(100lvh + ${count - 1} * 60svh)` }) as React.CSSProperties;

/** El scroll pasa de parada en parada. `pick` lleva a una: con la sección fija mueve la página y, si no cabe, solo cambia. */
export function useStops(area: RefObject<HTMLElement | null>, count: number, change: (to: number) => void) {
  const last = useRef(0), { scrollYProgress } = useScroll({ target: area, offset: ["start start", "end end"] });
  // Lo que se recorre con la sección fija es lo que hay hasta su última parada. Con la ventana baja no hay paradas.
  const travel = () => [...(area.current?.querySelectorAll<HTMLElement>("[data-parada]") ?? [])].at(-1)?.offsetTop ?? 0;
  const go = (to: number) => { if (to === last.current) return; last.current = to; change(to); };
  useMotionValueEvent(scrollYProgress, "change", (p) => { const far = travel(); if (far > 0) go(Math.min(count - 1, Math.round((p * (area.current!.offsetHeight - innerHeight) / far) * (count - 1)))); });
  return (to: number) => { const far = travel(); if (far <= 0) go(to); else scrollTo({ top: area.current!.getBoundingClientRect().top + scrollY + (to / (count - 1)) * far }); };
}
