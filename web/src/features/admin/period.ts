import { features } from "@/config/features";
import { exampleReport, getReport } from "@/server/stats/report";

export type Query = Record<string, string | string[] | undefined>;
export const ranges = [7, 30, 90, 365];
/** Periodo elegido y datos inventados, que solo existen en local. Se conservan al cambiar de sección. */
export function readPeriod(query: Query) {
  const range = ranges.find((days) => String(days) === query.dias) ?? 30, example = features.local && query.datos === "ejemplo";
  const base = { ...(range !== 30 && { dias: String(range) }), ...(example && { datos: "ejemplo" }) };
  const url = (path: string, change: Record<string, string | number | undefined> = {}) => {
    const all = Object.entries({ ...base, ...change }).filter(([, value]) => value !== "" && value !== undefined).map(([key, value]) => [key, String(value)]);
    return `/es/admin${path}${all.length ? `?${new URLSearchParams(all)}` : ""}`;
  };
  return { range, example, url, load: () => (example ? exampleReport(range) : getReport(range)) };
}
export type Period = ReturnType<typeof readPeriod>;
export const one = (value: string | string[] | undefined, max = 100) => (typeof value === "string" ? value.trim().slice(0, max) : "");
