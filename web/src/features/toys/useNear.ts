import { createElement, useEffect, useState, useSyncExternalStore, type ComponentType, type RefObject } from "react";

let webgl: boolean | undefined;
/* Hay navegadores que dibujan con el procesador sin avisar. Solo se nota en el nombre del motor.
   Sin failIfMajorPerformanceCaveat: un móvil con gráfica podría rechazarlo y quedarse sin escenas. */
function graphics() {
  const gl = document.createElement("canvas").getContext("webgl2"); if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}
const told = new Set<() => void>();
function drawable() { if (webgl === undefined) { webgl = graphics(); told.forEach((tell) => tell()); } return webgl; }
/* La primera vez, preguntar por la gráfica cuesta. Va en su propia tarea, y no mientras la página despierta. */
const listen = (tell: () => void) => { told.add(tell); const ask = setTimeout(drawable, 0); return () => { told.delete(tell); clearTimeout(ask); }; };
/** Verdadero solo cuando ya se sabe que aquí no puede haber 3D. */
export const useFlat = () => useSyncExternalStore(listen, () => webgl === false, () => false);

/* Las escenas se preparan de una en una. La que se ve no espera; las demás, en orden, cuando termina la anterior. */
const line: (() => void)[] = [];
let turn = 0;
const hold = (ms: number) => { clearTimeout(turn); turn = window.setTimeout(next, ms); };
function next() {
  clearTimeout(turn); turn = 0;
  const go = line.shift(); if (!go) return;
  hold(3000);
  if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 500 }); else setTimeout(go, 50);
}
/** Lo llama World al pintar su primer fotograma. */
export const painted = () => next();

/** Verdadero desde que toca preparar la sección: en PC, todas nada más cargar; en táctil, la que se ve y las vecinas. Con margen, solo al entrar en él.
    Sin WebGL, o si lo dibuja el procesador en vez de la gráfica, no lo es nunca, y queda la ilustración de Stage. */
export function useNear(area: RefObject<HTMLElement | null>, margin?: string) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const box = area.current; if (!box) return;
    const show = () => setNear(drawable());
    const drop = () => { const at = line.indexOf(show); if (at >= 0) line.splice(at, 1); };
    const seen = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) return; stop(); if (!margin) hold(3000); show(); }, { rootMargin: `${margin ?? "0px"} 0px` });
    // Lo que no ocupa sitio, como el muñeco de las páginas interiores en el móvil, no entra en la cola.
    const ahead = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting || !box.offsetHeight) return; ahead.disconnect(); line.push(show); if (!turn) hold(matchMedia("(pointer: coarse)").matches ? 1400 : 300); }, { rootMargin: matchMedia("(pointer: coarse)").matches ? "55% 0px" : "2000% 0px" });
    const stop = () => { seen.disconnect(); ahead.disconnect(); drop(); };
    seen.observe(box); if (!margin) ahead.observe(box);
    return stop;
  }, [area, margin]);
  return near;
}

/** Trae el código de una escena cuando se usa. Con next/dynamic, React la enseña hasta 300 ms más tarde. Si no llega, Stage pone el dibujo. */
export function later<P extends object>(load: () => Promise<ComponentType<P>>) {
  let found: ComponentType<P> | null = null;
  return function Later(props: P) {
    const [scene, setScene] = useState(() => found);
    useEffect(() => {
      let live = true;
      load().then((made) => { found = made; if (live) setScene(() => made); }, () => {});
      return () => { live = false; };
    }, []);
    return scene && createElement(scene, props);
  };
}
