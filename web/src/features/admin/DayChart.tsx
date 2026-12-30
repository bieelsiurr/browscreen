"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { pillClass } from "@/components/ui/Button";

type Point = { day: string; value: number; before?: number };
type Series = { name: string; unit: [one: string, many: string]; points: Point[] };
const number = new Intl.NumberFormat("es-ES");
const short = (day: string) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));
const scale = (max: number) => { const step = 10 ** Math.floor(Math.log10(Math.max(max, 1))); return Math.max([1, 2, 5, 10].map((n) => n * step).find((n) => n >= max) ?? max, 2); };
/** Más de cuatro meses no caben por días: se suman por semanas, y la última puede ir incompleta. */
function weekly(points: Point[]) {
  if (points.length <= 120) return points;
  return Array.from({ length: Math.ceil(points.length / 7) }, (_, i) => points.slice(i * 7, i * 7 + 7)).map((week) => ({ day: week[0].day, value: week.reduce((sum, point) => sum + point.value, 0), before: week.reduce((sum, point) => sum + (point.before ?? 0), 0) }));
}

/** Barras por día, con el periodo anterior en una línea blanca. Se recorren con el ratón, el dedo o las flechas del teclado. Con varias medidas, se elige una. */
export function DayChart({ title, series }: { title: string; series: Series[] }) {
  const [active, setActive] = useState<number | null>(null), [chosenSeries, setSeries] = useState(0);
  const { points: daily, unit, name } = series[chosenSeries], points = weekly(daily), byWeek = points.length !== daily.length, compared = points.some((point) => point.before);
  const top = scale(Math.max(...points.map((point) => Math.max(point.value, point.before ?? 0)))), chosen = active === null ? null : points[active];
  const count = (value: number) => number.format(value), say = (point: Point) => `${count(point.value)} ${point.value === 1 ? unit[0] : unit[1]}`;
  const when = (point: Point) => `${byWeek ? "Semana del " : ""}${short(point.day)}`;
  const move = (x: number, box: DOMRect) => setActive(Math.min(points.length - 1, Math.max(0, Math.floor(((x - box.left) / box.width) * points.length))));
  const label = series.length > 1 ? `${title}: ${name}` : title;
  return (
    <figure data-chart className="min-w-0">
      <figcaption className="mb-4 flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="text-xl">{title}</h2>
        {series.length > 1 && <span role="group" aria-label="Qué se ve" className="flex flex-wrap gap-2">{series.map((item, i) => <button key={item.name} type="button" aria-pressed={i === chosenSeries} onClick={() => { setSeries(i); setActive(null); }} className={pillClass(i === chosenSeries)}>{item.name}</button>)}</span>}
      </figcaption>
      <div className="mb-3 flex min-h-6 flex-wrap justify-between gap-x-5 text-[0.9375rem] text-gris">
        <span className="flex gap-5">{compared && <><span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-[3px] bg-neon" />Este periodo</span><span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-0.5 w-4 bg-white" />Periodo anterior</span></>}</span>
        <output className="tabular-nums">{chosen && <>{when(chosen)} · <strong className="text-white">{say(chosen)}</strong>{compared && ` · antes ${count(chosen.before ?? 0)}`}</>}</output>
      </div>
      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2">
        <div aria-hidden="true" className="flex h-56 -translate-y-2 flex-col justify-between text-right text-sm text-gris tabular-nums"><span>{count(top)}</span><span>{count(top / 2)}</span><span>0</span></div>
        <div role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={active ?? points.length - 1} aria-valuetext={`${when(chosen ?? points.at(-1)!)}, ${say(chosen ?? points.at(-1)!)}`}
          className="relative h-56 cursor-crosshair touch-pan-y"
          onPointerMove={(event) => move(event.clientX, event.currentTarget.getBoundingClientRect())} onPointerDown={(event) => move(event.clientX, event.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onFocus={() => setActive((old) => old ?? points.length - 1)}
          onKeyDown={(event) => { const to = { ArrowLeft: (active ?? points.length) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: points.length - 1 }[event.key]; if (to === undefined) return; event.preventDefault(); setActive(Math.min(points.length - 1, Math.max(0, to))); }}>
          {[0, 50, 100].map((y) => <span key={y} aria-hidden="true" className="absolute inset-x-0 border-t border-white/10" style={{ top: `${y}%` }} />)}
          <div aria-hidden="true" key={name} className="absolute inset-0 flex items-end">
            {points.map((point, i) => <span key={point.day} className="flex h-full min-w-0 flex-1 items-end justify-center px-px"><motion.span initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.35, ease: [0.3, 0, 0.2, 1] }} style={{ height: `${(point.value / top) * 100}%`, originY: 1 }} className={`w-full max-w-6 rounded-t-[4px] ${active === null || active === i ? "bg-neon" : "bg-neon/45"}`} /></span>)}
          </div>
          {compared && <svg aria-hidden="true" viewBox={`0 0 ${points.length} 100`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">{([["#101213", 5], ["#fff", 2]] as const).map(([stroke, strokeWidth]) => <polyline key={stroke} points={points.map((point, i) => `${i + 0.5},${100 - ((point.before ?? 0) / top) * 100}`).join(" ")} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}</svg>}
        </div>
        <div aria-hidden="true" className="col-start-2 mt-2 flex justify-between text-sm text-gris"><span>{short(points[0].day)}</span><span>{short(points.at(-1)!.day)}</span></div>
      </div>
    </figure>
  );
}
