import "server-only";
import { and, count, gte, inArray, sql, sum } from "drizzle-orm";
import { site } from "@/config/site";
import { getDb } from "@/server/db";
import { metric, user, type Kind } from "@/server/db/schema";
import { requireAdmin } from "@/server/auth/viewer";
import { shift, today, ZONE } from "./days";

export type Row = { label: string; count: number; before: number };
export type Totals = { visits: number; entries: number; downloads: number; signups: number };
export type Day = Totals & { day: string };
export type Report = {
  range: number;
  /** Los días pedidos y, en el mismo orden, los del periodo anterior. */
  days: Day[]; earlier: Day[];
  totals: Totals; before: Totals;
  /** Todo lo contado, por tipo y de más a menos. */
  top: (kind: Kind) => Row[];
  accounts: number;
};
type Grouped = { kind: Kind; label: string; now: number; before: number };
type Daily = { day: string; kind: string; count: number };
const DAILY: Kind[] = ["visit", "entry", "download"];

/** Junta los datos sueltos de los dos periodos, el pedido y el anterior. */
function build(range: number, groups: Grouped[], daily: Daily[], signups: { day: string; count: number }[], accounts: number): Report {
  const start = shift(today(), 1 - range), counts = new Map(daily.map((row) => [`${row.day} ${row.kind}`, row.count]));
  const on = (day: string): Day => ({
    day, visits: counts.get(`${day} visit`) ?? 0, entries: counts.get(`${day} entry`) ?? 0, downloads: counts.get(`${day} download`) ?? 0,
    signups: signups.find((row) => row.day === day)?.count ?? 0,
  });
  const days = Array.from({ length: range }, (_, i) => on(shift(start, i))), earlier = Array.from({ length: range }, (_, i) => on(shift(start, i - range)));
  const add = (list: Day[]) => list.reduce<Totals>((all, day) => ({ visits: all.visits + day.visits, entries: all.entries + day.entries, downloads: all.downloads + day.downloads, signups: all.signups + day.signups }), { visits: 0, entries: 0, downloads: 0, signups: 0 });
  return {
    range, days, earlier, totals: add(days), before: add(earlier),
    top: (kind) => groups.filter((row) => row.kind === kind).map(({ label, now, before }) => ({ label, count: now, before })).sort((a, b) => b.count - a.count || b.before - a.before),
    accounts,
  };
}

const dayOf = (column: typeof user.createdAt) => sql<string>`to_char(${column} at time zone ${sql.raw(`'${ZONE}'`)}, 'YYYY-MM-DD')`;

export async function getReport(range: number): Promise<Report> {
  await requireAdmin();
  const db = await getDb(), start = shift(today(), 1 - range), from = shift(start, -range), since = new Date(Date.parse(`${from}T00:00:00Z`) - 86_400_000);
  const joined = dayOf(user.createdAt), part = (current: boolean) => sql<number>`coalesce(sum(${metric.count}) filter (where ${metric.day} ${sql.raw(current ? ">=" : "<")} ${start}), 0)`.mapWith(Number);
  const [groups, daily, signups, [people]] = await Promise.all([
    db.select({ kind: metric.kind, label: metric.label, now: part(true), before: part(false) }).from(metric).where(gte(metric.day, from)).groupBy(metric.kind, metric.label),
    db.select({ day: metric.day, kind: metric.kind, count: sum(metric.count).mapWith(Number) }).from(metric).where(and(gte(metric.day, from), inArray(metric.kind, DAILY))).groupBy(metric.day, metric.kind),
    db.select({ day: joined, count: count() }).from(user).where(gte(user.createdAt, since)).groupBy(joined),
    db.select({ total: count() }).from(user),
  ]);
  const inside = <T extends { day: string }>(rows: T[]) => rows.filter((row) => row.day >= from);
  return build(range, groups, daily, inside(signups), people.total);
}

/** Datos inventados, siempre iguales, para ver el panel lleno en local. No tocan la base de datos. */
export function exampleReport(range: number): Report {
  const noise = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const span = range * 2, start = shift(today(), 1 - range), days = Array.from({ length: span }, (_, i) => ({ day: shift(today(), i + 1 - span), i: 730 - span + i }));
  const rows: { day: string; kind: Kind; label: string; count: number }[] = [];
  const split = (day: string, kind: Kind, total: number, parts: [string, number][]) => { for (const [label, share] of parts) rows.push({ day, kind, label, count: Math.round(total * share) }); };
  for (const { day, i } of days) {
    const visits = 40 + i * 0.28 + noise(i) * 70 + ([0, 6].includes(new Date(day).getUTCDay()) ? 45 : 0), entries = visits * 0.46;
    const pages: [string, number][] = [["/", 0.42], ["/descargar", 0.19], ["/help", 0.1], ["/tele-como-segundo-monitor", 0.09], ["/tablet-como-segundo-monitor", 0.06], ["/miracast-no-funciona", 0.05], ["/cambios", 0.04], ["/guias", 0.03], ["/privacidad", 0.02]];
    split(day, "visit", visits, pages); split(day, "entry", entries, pages.slice(0, 6)); split(day, "left", visits, pages); split(day, "end", visits * 0.41, pages);
    for (const [n, [label, share]] of pages.entries()) rows.push({ day, kind: "stay", label, count: Math.round(visits * share * (24 + n * 11)) });
    split(day, "source", entries, [["google.com", 0.34], ["directo", 0.27], ["reddit.com", 0.14], ["youtube.com", 0.09], ["bing.com", 0.05], ["chatgpt.com", 0.04]]);
    split(day, "campaign", entries, [["reddit / post / lanzamiento", 0.08], ["youtube / video / tele-vieja", 0.05]]);
    split(day, "country", entries, [["ES", 0.44], ["MX", 0.13], ["US", 0.12], ["AR", 0.08], ["GB", 0.05], ["CO", 0.05], ["DE", 0.04]]);
    split(day, "device", entries, [["movil", 0.52], ["pc", 0.4], ["tablet", 0.06], ["tele", 0.02]]); split(day, "language", entries, [["es", 0.71], ["en", 0.29]]);
    split(day, "browser", entries, [["Chrome", 0.55], ["Safari", 0.22], ["Edge", 0.11], ["Firefox", 0.06], ["Samsung Internet", 0.05]]); split(day, "system", entries, [["Android", 0.34], ["Windows", 0.35], ["iOS", 0.21], ["macOS", 0.05], ["Tele", 0.02]]);
    split(day, "action", entries, [["descargar-portada", 0.21], ["como-funciona", 0.17], ["descargar-cabecera", 0.09], ["ensayo-empezado", 0.11], ["ensayo-terminado", 0.06], ["compartir", 0.07], ["duda-1", 0.08], ["duda-2", 0.06], ["duda-4", 0.03], ["idioma-en", 0.03]]);
    for (const name of ["LCP", "INP", "CLS", "FCP", "TTFB"]) for (const [n, device] of ["movil", "pc"].entries()) split(day, "vital", entries * 0.4, [[`${name} ${device} good`, 0.86 - n * 0.02 - (name === "LCP" ? 0.12 : 0)], [`${name} ${device} needs-improvement`, 0.1], [`${name} ${device} poor`, 0.04]]);
    split(day, "missing", 1.4, [["/precios", 0.6], ["/linux", 0.5]]); if (noise(i + 77) > 0.9) rows.push({ day, kind: "error", label: "TypeError · /", count: 1 });
    const weekday = (new Date(day).getUTCDay() + 6) % 7; split(day, "hour", visits, Array.from({ length: 24 }, (_, h): [string, number] => [`${weekday} ${h}`, (Math.exp(-((h - 21) ** 2) / 14) + 0.45 * Math.exp(-((h - 13) ** 2) / 20)) / 10]));
    split(day, "download", visits * (0.1 + noise(i + 500) * 0.09), [[site.release.version, 0.8], ["0.4.2", 0.2]]);
  }
  const groups = new Map<string, Grouped>(), daily = new Map<string, Daily>();
  for (const { day, kind, label, count: value } of rows) {
    const key = `${kind} ${label}`, group = groups.get(key) ?? { kind, label, now: 0, before: 0 }; group[day >= start ? "now" : "before"] += value; groups.set(key, group);
    if (DAILY.includes(kind)) { const own = `${day} ${kind}`, one = daily.get(own) ?? { day, kind, count: 0 }; one.count += value; daily.set(own, one); }
  }
  return build(range, [...groups.values()], [...daily.values()], days.map(({ day, i }) => ({ day, count: Math.round(noise(i + 900) * 5) })), 312);
}
