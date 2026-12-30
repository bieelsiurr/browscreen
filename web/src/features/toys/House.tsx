"use client";
import { Stage } from "./Stage";
import { useRef, useState } from "react";
import { Bubble } from "./Bubble";
import { useShow, type Icon, type Kind } from "./show";
import { Stops } from "./Stops";
import { later, useNear } from "./useNear";
import { tallFor, useStops } from "./useStops";
import type { Dictionary } from "@/i18n/es";

const Scene = later(() => import("./HouseScene").then((m) => m.HouseScene));
type Use = keyof Dictionary["uses"]["items"];
const stops: { use?: Use; at: Kind; icon: Icon }[] = [{ at: "pc", icon: "code" }, { use: "study", at: "tablet", icon: "notes" }, { use: "code", at: "tv", icon: "code" }, { use: "play", at: "phone", icon: "chat" }, { use: "stream", at: "tablet", icon: "chat" }, { use: "present", at: "tv", icon: "slides" }];

/** La casa se queda fija y el scroll lleva la ventana de habitante en habitante. Cada parada es un uso. */
export function House({ t, uses }: { t: Dictionary["toys"]["house"]; uses: Dictionary["uses"] }) {
  const area = useRef<HTMLElement>(null), bubble = useRef<HTMLDivElement>(null), near = useNear(area), show = useShow("pc"), [stop, setStop] = useState(0), use = stops[stop].use;
  const pick = useStops(area, stops.length, (to) => { setStop(to); show.give(stops[to].at, stops[to].icon); });
  // Si alguien lleva la ventana a otro sitio, habla quien la tiene.
  const own = stops[stop].at === show.at && stops[stop].icon === show.icon;
  return (
    <section id="usos" ref={area} style={tallFor(stops.length)} className="relative snap-start snap-always bg-[#00705a] tall:h-(--alto)">
      <Stops count={stops.length} />
      <div className="relative h-[max(34rem,100svh)] overflow-hidden tall:sticky tall:top-0 tall:h-lvh">
        <Stage kind={show.at} layout="house">{near && <Scene area={area} show={show} bubble={bubble} near={Boolean(use)} />}{near && <Bubble ref={bubble} text={show.held ? t.held : use && own ? t.lines[use] : t.voices[show.at]} />}</Stage>
        <div className="pointer-events-none absolute z-10 landscape:top-1/2 landscape:left-[max(1.125rem,3.6vw)] landscape:w-[min(31rem,27vw)] landscape:-translate-y-1/2 portrait:inset-x-[1.125rem] portrait:top-24">
          <div className="flex min-h-[8.75rem] flex-col landscape:min-h-[clamp(9rem,17vw,19rem)] landscape:justify-end">
            <h2 className={use ? "text-[clamp(1.125rem,1.35vw,1.5rem)] leading-snug font-semibold tracking-normal text-neon" : "titular"}>{t.title}</h2>
            <p key={stop} className={`mt-[clamp(.5rem,1vw,1rem)] animate-[aparece_.35s_ease-out] text-balance ${use ? "text-[clamp(1.75rem,min(2.7vw,5.6svh),3.25rem)] leading-[1.1] font-semibold tracking-[-.02em]" : "max-w-[34ch] text-[clamp(1.125rem,1.35vw,1.5rem)] leading-snug text-white/90"}`}>{use ? uses.items[use].text : t.text}</p>
          </div>
          <div role="group" aria-label={uses.label} className="pointer-events-auto mt-[clamp(.5rem,1.6vw,1.75rem)] flex flex-wrap gap-2">
            {stops.map(({ use: key }, i) => key && <button key={key} type="button" data-use={key} aria-pressed={i === stop} onClick={() => pick(i)} className="press min-h-11 rounded-full bg-black/22 px-4 text-[1.0625rem] font-semibold hover:bg-black/40 aria-pressed:bg-neon aria-pressed:text-tinta">{uses.items[key].name}</button>)}
          </div>
        </div>
      </div>
    </section>
  );
}
