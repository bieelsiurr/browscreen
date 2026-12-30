import Link from "next/link";
import type { ReactNode } from "react";
import { LuArrowDown, LuArrowUp, LuFlaskConical } from "react-icons/lu";
import { pillClass } from "@/components/ui/Button";
import { features } from "@/config/features";
import type { Row } from "@/server/stats/report";
import { ranges, type Period } from "./period";
import { showNumber, showShare } from "./show";

export { smallButton } from "./button";

/** Título de la sección, con el periodo a la derecha si los datos dependen de él. */
export function Head({ title, text, period, path = "", children }: { title: string; text?: ReactNode; period?: Period; path?: string; children?: ReactNode }) {
  return <>
    <div className="admin-head">
      <div><h1 className="text-[clamp(1.875rem,3vw,2.75rem)]">{title}</h1>{text && <p className="mt-2 max-w-[70ch] text-gris">{text}</p>}</div>
      {period && <nav aria-label="Periodo" className="flex flex-wrap gap-2">
        {ranges.map((days) => <Link key={days} href={period.url(path, { dias: days })} aria-current={days === period.range ? "true" : undefined} className={pillClass(days === period.range)}>{days === 365 ? "Un año" : `${days} días`}</Link>)}
        {features.local && <Link href={period.url(path, { datos: period.example ? "" : "ejemplo" })} className={pillClass(period.example)}><LuFlaskConical aria-hidden="true" />{period.example ? "Ver los reales" : "Ver un ejemplo"}</Link>}
      </nav>}
      {children}
    </div>
    {period?.example && <p role="status" className="mb-8 border-l-3 border-neon pl-4 font-semibold text-neon">Datos inventados, para ver cómo queda el panel lleno. Los informes y las cuentas sí son los reales.</p>}
  </>;
}
/** Cambio frente al periodo anterior. Lleva flecha y signo: el color no es lo único que lo dice. */
export function Delta({ now, before, good = "up" }: { now: number; before: number; good?: "up" | "down" }) {
  if (!before) return <span className="text-gris">{now ? "Nuevo" : "Sin datos"}</span>;
  const change = Math.round((now / before - 1) * 100);
  if (!change) return <span className="text-gris">Igual</span>;
  const up = change > 0, Icon = up ? LuArrowUp : LuArrowDown;
  return <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${up === (good === "up") ? "text-menta" : "text-[#ffb3a8]"}`}><Icon aria-hidden="true" />{up ? "+" : "−"}{showNumber(Math.abs(change))} %</span>;
}
export type Fact = { label: string; value: string; note?: ReactNode; now?: number; before?: number; good?: "up" | "down" };
/** Cifras principales, en una sola caja. */
export const Facts = ({ items }: { items: Fact[] }) => (
  <dl data-cifras className="grid grid-cols-2 gap-x-8 gap-y-7 rounded-3xl border border-white/10 bg-panel p-[clamp(1.25rem,2.4vw,1.875rem)] xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none">
    {items.map(({ label, value, note, now, before, good }) => <div key={label} className="flex min-w-0 flex-col"><dt className="text-gris">{label}</dt><dd className="my-1.5 text-[clamp(2rem,2.7vw,2.875rem)] leading-none font-semibold tracking-[-.03em]">{value}</dd><dd className="flex flex-wrap gap-x-2 text-[0.9375rem] text-gris">{now !== undefined && <Delta now={now} before={before ?? 0} good={good} />}{note}</dd></div>)}
  </dl>
);
export const Block = ({ title, text, id, side, children }: { title: string; text?: ReactNode; id?: string; side?: ReactNode; children: ReactNode }) => (
  <section id={id} className="min-w-0 scroll-mt-8 border-t border-white/12 py-9"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-2xl">{title}</h2>{text && <p className="mt-1.5 max-w-[70ch] text-gris">{text}</p>}</div>{side}</div>{children}</section>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-gris">{children}</p>;

/** Lista con barras: cuánto, qué parte del total y cómo ha cambiado. */
export function Ranking({ title, rows, empty, name = (label) => label, limit = 8, link }: { title: string; rows: Row[]; empty: string; name?: (label: string) => string; limit?: number; link?: (label: string) => string | null }) {
  const real = rows.filter((row) => row.count > 0), all = real.reduce((sum, row) => sum + row.count, 0), top = Math.max(1, ...real.map((row) => row.count)), rest = real.slice(limit);
  const line = (row: Row) => { const href = link?.(row.label), text = name(row.label); return (
    <li key={row.label} className="min-w-0">
      <span className="flex items-baseline justify-between gap-4">{href ? <a href={href} className="enlace truncate underline underline-offset-4" title={text}>{text}</a> : <span className="truncate" title={text}>{text}</span>}<span className="flex shrink-0 items-baseline gap-3 tabular-nums"><span className="text-[0.9375rem] text-gris">{showShare(row.count, all)}</span><strong className="min-w-10 text-right">{showNumber(row.count)}</strong></span></span>
      <span aria-hidden="true" className="mt-1.5 block h-1 rounded-r-[4px] bg-neon" style={{ width: `${(row.count / top) * 100}%` }} />
    </li>
  ); };
  return (
    <section className="min-w-0"><h2 className="mb-4 text-xl">{title}</h2>
      {real.length ? <><ul className="grid gap-3.5">{real.slice(0, limit).map(line)}</ul>{rest.length > 0 && <details className="mt-3"><summary className="inline-flex min-h-11 items-center font-semibold text-neon">Ver {rest.length} más</summary><ul className="mt-2 grid gap-3.5">{rest.slice(0, 100).map(line)}</ul></details>}</> : <Empty>{empty}</Empty>}
    </section>
  );
}
/** Tabla que se desplaza por dentro en pantallas estrechas. */
export function Table({ label, heads, rows }: { label: string; heads: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <div className="relative max-h-[34rem] overflow-auto" tabIndex={0} role="region" aria-label={label}><table className="w-full text-left tabular-nums">
      <thead className="sticky top-0 bg-[#101213]"><tr className="text-gris">{heads.map((head, i) => <th key={head} scope="col" className={`py-2 font-semibold whitespace-nowrap ${i ? "pl-6 text-right" : ""}`}>{head}</th>)}</tr></thead>
      <tbody>{rows.map(({ key, cells }) => <tr key={key} className="border-t border-white/10">{cells.map((cell, i) => (i ? <td key={i} className="py-2.5 pl-6 text-right whitespace-nowrap">{cell}</td> : <th key={i} scope="row" className="py-2.5 font-normal">{cell}</th>))}</tr>)}</tbody>
    </table></div>
  );
}
/** Pasos seguidos, cada uno con su parte del primero. Son totales, no personas: por eso se dice que es aproximado. */
export function Funnel({ steps }: { steps: { label: string; count: number }[] }) {
  const top = Math.max(1, steps[0].count);
  return <ol className="grid gap-4">{steps.map(({ label, count }, i) => <li key={label}><span className="flex items-baseline justify-between gap-4"><span>{label}</span><span className="flex items-baseline gap-3 tabular-nums">{i > 0 && <span className="text-[0.9375rem] text-gris">{showShare(count, steps[0].count)} de las visitas</span>}<strong className="min-w-10 text-right">{showNumber(count)}</strong></span></span><span aria-hidden="true" className="mt-1.5 block h-3 rounded-r-[4px] bg-neon" style={{ width: `${Math.min(100, (count / top) * 100)}%` }} /></li>)}</ol>;
}
const week = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
/** Páginas vistas por día de la semana y hora de Madrid. Un solo color, de menos a más. */
export function Hours({ rows }: { rows: Row[] }) {
  const counts = new Map(rows.map((row) => [row.label, row.count])), top = Math.max(0, ...counts.values());
  if (!top) return <Empty>Todavía no hay visitas.</Empty>;
  const best = rows.reduce((a, b) => (b.count > a.count ? b : a)), [day, hour] = best.label.split(" ").map(Number);
  return <>
    <p className="mb-4">El mejor momento: <strong>{week[day].toLowerCase()} de {hour} a {hour + 1} h</strong>, con {showNumber(best.count)} páginas vistas.</p>
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Visitas por día y hora"><table className="w-full min-w-[40rem] table-fixed border-separate border-spacing-[2px] text-sm">
      <thead><tr><td className="w-20" />{Array.from({ length: 24 }, (_, h) => <th key={h} scope="col" className="font-normal text-gris">{h % 3 ? <span className="sr-only">{h}</span> : h}</th>)}</tr></thead>
      <tbody>{week.map((name, d) => <tr key={name}><th scope="row" className="pr-2 text-left font-normal text-gris">{name}</th>{Array.from({ length: 24 }, (_, h) => { const value = counts.get(`${d} ${h}`) ?? 0; return <td key={h} title={`${name}, ${h} h: ${showNumber(value)}`} className="h-6 rounded-[3px] p-0" style={{ background: value ? `color-mix(in oklab, #00fc96 ${Math.round(12 + (value / top) * 88)}%, #171b1b)` : "#171b1b" }}><span className="sr-only">{value}</span></td>; })}</tr>)}</tbody>
    </table></div>
  </>;
}
