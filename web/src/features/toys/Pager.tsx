"use client";
import { useEffect } from "react";

const QUIET = 150;
/** Con la rueda, cada gesto pasa a la parada siguiente. El encaje de CSS solo devolvería la página a su sitio con una muesca suelta.
    El dedo, el teclado y la barra usan el encaje normal, en globals.css. */
export function Pager() {
  useEffect(() => {
    const tall = matchMedia("(min-height: 560px)");
    let moving = false, free = 0, last = 0, force = 0, spent = false;
    const tops = () => [...document.querySelectorAll<HTMLElement>(".snap-start")].filter((node) => node.offsetHeight > 0).map((node) => Math.round(node.getBoundingClientRect().top + scrollY)).sort((a, b) => a - b);
    const done = () => { moving = false; };
    const wheel = (event: WheelEvent) => {
      if (!tall.matches || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
      const now = event.timeStamp, size = Math.abs(event.deltaY), fresh = now - last > QUIET || (size >= 30 && size >= force);
      // `spent`: este gesto ya movió la página y lo que llega es su inercia. El navegador puede juntar varios avisos en uno mayor, así que hace falta una pausa, o seguir girando un rato.
      if (now - last > QUIET * 2 || (fresh && now > free + 600)) spent = false;
      last = now; force = size;
      if (moving && now < free) return event.preventDefault();
      const points = tops(), y = Math.round(scrollY), at = points.findLastIndex((top) => top <= y + 2), down = event.deltaY > 0;
      if (down && at === points.length - 1) { if (spent) event.preventDefault(); return; } // De la última escena al pie se baja con libertad, pero no por inercia.
      const next = points[at + 1] ?? document.documentElement.scrollHeight, start = points[at] ?? 0;
      // Una sección bastante más alta que la pantalla se recorre con normalidad.
      const up = y > start + 2; if (down ? next - y > innerHeight * 1.08 : up && y - size > start) return;
      event.preventDefault();
      if (!fresh) return; // Lo que queda de inercia del panel táctil no cuenta como otro gesto.
      const to = down ? Math.min(next, document.documentElement.scrollHeight - innerHeight) : up ? start : at > 0 ? Math.max(points[at - 1], start - innerHeight) : y;
      if (Math.abs(to - y) < 2) return;
      moving = spent = true; free = now + 1200; scrollTo({ top: to });
    };
    addEventListener("wheel", wheel, { passive: false }); addEventListener("scrollend", done);
    return () => { removeEventListener("wheel", wheel); removeEventListener("scrollend", done); };
  }, []);
  return null;
}
