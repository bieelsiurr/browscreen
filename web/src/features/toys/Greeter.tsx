"use client";
import { useRef } from "react";
import type { Guest } from "./Band";
import { Bubble } from "./Bubble";
import { later, useNear } from "./useNear";

const Scene = later(() => import("./GuestScene").then((m) => m.GuestScene));
/** Muñeco centrado que recibe en las páginas privadas. */
export function Greeter({ kind, line, asleep }: Guest) {
  const stage = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null), near = useNear(stage);
  return <div ref={stage} className="relative mx-auto mb-4 h-52 w-full max-w-80 max-h-[26svh]">{near && <Scene area={stage} kind={kind} asleep={Boolean(asleep)} bubble={bubble} />}{near && <Bubble ref={bubble} text={line} />}</div>;
}
