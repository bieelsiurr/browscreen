"use client";
import { useRef, type ReactNode } from "react";
import { Bubble } from "./Bubble";
import type { Kind } from "./show";
import { later, useNear } from "./useNear";

const Scene = later(() => import("./GuestScene").then((m) => m.GuestScene));
export type Guest = { kind: Kind; line: string; asleep?: boolean };

/** Franja de color con el título de una página interior y, en pantallas anchas, un muñeco que la presenta. */
export function Band({ color, guest, children }: { color: string; guest?: Guest; children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null), near = useNear(stage);
  return (
    <div ref={area} style={{ background: color }} className="overflow-hidden">
      <div className={`wrap grid pt-[clamp(6.5rem,8vw,9rem)] ${guest ? "items-center lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:pt-[5.5rem]" : ""}`}>
        <div className={guest ? "pb-[clamp(2.5rem,4vw,4.5rem)] lg:py-10" : "pb-[clamp(2.5rem,4vw,4.5rem)]"}>{children}</div>
        {guest && <div ref={stage} className="relative hidden h-[21rem] lg:block">{near && <Scene area={area} kind={guest.kind} asleep={Boolean(guest.asleep)} bubble={bubble} />}{near && <Bubble ref={bubble} text={guest.line} />}</div>}
      </div>
    </div>
  );
}
