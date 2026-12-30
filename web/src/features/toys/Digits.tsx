"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Spot } from "./DigitsScene";
import { Painted, SceneError } from "./Stage";
import { later, useFlat, useNear } from "./useNear";

const Scene = later(() => import("./DigitsScene").then((m) => m.DigitsScene));

/** Los números 1, 2 y 3 de unos pasos, hechos muñecos que entran por su título. Cada hueco es un Place, y el título lleva data-titulo. */
export function Digits({ children }: { children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), spots = useRef<Spot[]>([]), near = useNear(area), flat = useFlat(), [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => {
    const box = area.current!, places = [...box.querySelectorAll<HTMLElement>("[data-numero]")];
    const measure = () => {
      const at = stage.current!.getBoundingClientRect();
      spots.current = places.map((place, i) => { const floor = place.getBoundingClientRect(), title = place.parentElement!.querySelector("[data-titulo]")!.getBoundingClientRect(); return { from: floor.left - at.left, to: title.right - at.left, floor: floor.bottom - at.top, seen: spots.current[i]?.seen ?? false }; });
    };
    measure();
    const sizes = new ResizeObserver(measure); sizes.observe(box);
    const seen = new IntersectionObserver((list) => list.forEach((entry) => { if (entry.isIntersecting) { spots.current[places.indexOf(entry.target as HTMLElement)].seen = true; seen.unobserve(entry.target); } }), { rootMargin: "0px 0px -18% 0px", threshold: 1 });
    places.forEach((place) => seen.observe(place));
    return () => { sizes.disconnect(); seen.disconnect(); };
  }, []);
  // Si la escena no llega, vuelve el número escrito.
  useEffect(() => { if (!near || ready) return; const wait = setTimeout(() => setFailed(true), 9000); return () => clearTimeout(wait); }, [near, ready]);
  return (
    <div ref={area} data-plano={flat || (failed && !ready) || undefined} className="group/pasos relative">
      {children}
      <div ref={stage} className="pointer-events-none absolute -top-8 bottom-0 left-1/2 w-screen -translate-x-1/2"><Painted value={setReady}><SceneError reset={() => setFailed(true)}>{near && <Scene area={area} spots={spots} />}</SceneError></Painted></div>
    </div>
  );
}

/** El suelo de un muñeco. El número sigue escrito, y se ve solo donde no hay 3D. */
export const Place = ({ n }: { n: number }) => <div data-numero className="flex h-[5rem] items-end"><span aria-hidden="true" className="invisible text-6xl leading-none font-semibold text-neon group-data-[plano]/pasos:visible">{n}</span></div>;
