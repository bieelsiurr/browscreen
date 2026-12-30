"use client";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Subraya el título de un apartado hasta que la página se aleja de él. Devuelve cómo quitarlo ya. */
function underline(id: string) {
  const section = document.getElementById(id), title = section?.querySelector("h2"); if (!section || !title) return () => {};
  let arrived = false;
  const look = () => {
    // El último apartado puede no llegar arriba: cuenta hasta donde da la página.
    const root = document.documentElement, goal = Math.min(section.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(root).scrollPaddingTop), root.scrollHeight - innerHeight), away = Math.abs(scrollY - goal);
    if (away < 8) arrived = true; else if (arrived && away > innerHeight * 0.35) stop();
  };
  // Si alguien se mueve a mitad de camino, el viaje ha terminado.
  const take = () => { arrived = true; };
  const stop = () => { delete title.dataset.elegido; removeEventListener("scroll", look); removeEventListener("wheel", take); removeEventListener("touchmove", take); };
  title.dataset.elegido = ""; addEventListener("scroll", look, { passive: true }); addEventListener("wheel", take, { passive: true }); addEventListener("touchmove", take, { passive: true }); look();
  return stop;
}

type Item = { id: string; q: string };
/** Índice de la ayuda. Marca el apartado que se está leyendo. */
export function HelpNav({ label, items }: { label: string; items: Item[] }) {
  const [expanded, setExpanded] = useState(false);
  const clear = useRef(() => {});
  useEffect(() => () => clear.current(), []);
  const [current, setCurrent] = useState(items[0].id);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      // Un poco por debajo de donde quedan los títulos al pulsar un enlace, ver scroll-padding-top.
      const line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 32;
      const passed = items.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line);
      setCurrent((passed.at(-1) ?? items[0]).id);
    };
    const later = () => { frame ||= requestAnimationFrame(look); };
    look(); addEventListener("scroll", later, { passive: true }); addEventListener("resize", later);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", later); removeEventListener("resize", later); };
  }, [items]);
  return (
    <nav aria-label={label} className="lg:sticky lg:top-24 lg:max-h-[calc(100svh-7rem)] lg:overflow-y-auto">
      <button type="button" className="flex min-h-11 w-full items-center justify-between font-semibold text-neon lg:hidden" aria-controls="help-index" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{label}<span aria-hidden>{expanded ? "−" : "+"}</span></button>
      <ul id="help-index" className={expanded ? "" : "max-lg:hidden"}>{items.map(({ id, q }) => (
      <li key={id} className="relative">
        {id === current && <motion.span layoutId="ayuda" transition={{ duration: 0.25, ease: [0.3, 0, 0.2, 1] }} aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full bg-neon max-lg:hidden" />}
        {/* La copia oculta en negrita reserva el sitio: al cambiar no se mueve nada. */}
        <a href={`#${id}`} onClick={() => { clear.current(); clear.current = underline(id); }} aria-current={id === current ? "location" : undefined} className="enlace grid min-h-11 content-center rounded-xl px-4 text-suave hover:bg-white/8 lg:aria-[current]:font-bold lg:aria-[current]:text-white"><span className="col-start-1 row-start-1">{q}</span><span aria-hidden="true" className="invisible col-start-1 row-start-1 font-bold">{q}</span></a>
      </li>
    ))}</ul></nav>
  );
}
