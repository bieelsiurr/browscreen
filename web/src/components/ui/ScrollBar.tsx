"use client";
import { motion, useMotionValue } from "motion/react";
import { useEffect, useRef, type PointerEvent } from "react";

const GAP = 4;
/** Barra de scroll fina que flota sobre la página. La del navegador reserva un borde, que se veía de otro color. Con el dedo se queda la del sistema. */
export function ScrollBar() {
  const y = useMotionValue(0), height = useMotionValue(0), held = useRef<{ at: number; from: number } | null>(null);
  const room = () => ({ far: document.documentElement.scrollHeight - innerHeight, way: innerHeight - GAP * 2 - height.get() });
  useEffect(() => {
    const root = document.documentElement, mouse = matchMedia("(pointer: fine)");
    const place = () => {
      const far = root.scrollHeight - innerHeight, size = far > 1 ? Math.max(36, (innerHeight - GAP * 2) * (innerHeight / root.scrollHeight)) : 0;
      height.set(size); y.set(GAP + (far > 1 ? (scrollY / far) * (innerHeight - GAP * 2 - size) : 0));
    };
    const pick = () => { root.toggleAttribute("data-barra", mouse.matches); place(); };
    const watch = new ResizeObserver(place); watch.observe(document.body);
    pick(); mouse.addEventListener("change", pick); addEventListener("scroll", place, { passive: true }); addEventListener("resize", place);
    return () => { root.removeAttribute("data-barra"); watch.disconnect(); mouse.removeEventListener("change", pick); removeEventListener("scroll", place); removeEventListener("resize", place); };
  }, [height, y]);

  const grab = (event: PointerEvent<HTMLDivElement>) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); held.current = { at: event.clientY, from: scrollY }; document.documentElement.style.scrollSnapType = "none"; };
  const drag = (event: PointerEvent) => { if (!held.current) return; const { far, way } = room(); scrollTo({ top: held.current.from + ((event.clientY - held.current.at) / way) * far, behavior: "instant" }); };
  const drop = () => { held.current = null; document.documentElement.style.scrollSnapType = ""; };
  return (
    <motion.div aria-hidden="true" data-pulgar style={{ y, height }} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} className="group fixed top-0 right-0 z-40 hidden w-3 touch-none pointer-fine:block">
      <span className="absolute inset-y-0 right-[3px] w-1 rounded-full bg-white/45 transition-colors group-hover:bg-neon group-active:bg-neon" />
    </motion.div>
  );
}
