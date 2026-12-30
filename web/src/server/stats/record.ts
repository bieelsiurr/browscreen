import "server-only";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { actions, devices, ratings, vitals } from "@/config/actions";
import { publicPages } from "@/config/pages";
import { isLocale } from "@/i18n/config";
import { pageKey } from "@/i18n/languagePath";
import { getDb } from "@/server/db";
import { metric, type Kind } from "@/server/db/schema";
import { browserOf, isTv, systemOf } from "./agent";
import { today, ZONE } from "./days";

/** Los textos que llegan de fuera tienen un tope diario. Pasado, los nuevos se agrupan: nadie puede llenar la tabla. */
const open: Kind[] = ["source", "campaign", "missing", "error"], MAX_LABELS = 200, MAX_SECONDS = 1800;
type Entry = [kind: Kind, label: string, amount?: number];
type Context = { agent: string; country: string | null; ownHost: string };

async function add(entries: Entry[]) {
  if (!entries.length) return;
  const db = await getDb(), day = today(), totals = new Map<string, { kind: Kind; label: string; count: number }>();
  const extra = entries.filter(([kind]) => open.includes(kind)), full = new Set<string>();
  if (extra.length) {
    const kinds = [...new Set(extra.map(([kind]) => kind))];
    const [sizes, known] = await Promise.all([
      db.select({ kind: metric.kind, total: count() }).from(metric).where(and(eq(metric.day, day), inArray(metric.kind, kinds))).groupBy(metric.kind),
      db.select({ kind: metric.kind, label: metric.label }).from(metric).where(and(eq(metric.day, day), inArray(metric.kind, kinds), inArray(metric.label, extra.map(([, label]) => label)))),
    ]);
    for (const [kind, label] of extra) if ((sizes.find((row) => row.kind === kind)?.total ?? 0) >= MAX_LABELS && !known.some((row) => row.kind === kind && row.label === label)) full.add(`${kind} ${label}`);
  }
  for (const [kind, text, amount = 1] of entries) {
    const label = full.has(`${kind} ${text}`) ? "otros" : text, key = `${kind} ${label}`, row = totals.get(key);
    if (row) row.count += amount; else totals.set(key, { kind, label, count: amount });
  }
  // Siempre en el mismo orden: dos visitas a la vez no se bloquean entre ellas.
  const rows = [...totals].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, row]) => ({ day, ...row }));
  await db.insert(metric).values(rows).onConflictDoUpdate({ target: [metric.day, metric.kind, metric.label], set: { count: sql`${metric.count} + excluded.count` } });
}

/** Página pública sin idioma. Una guía cuenta igual en los dos. Null si no es de la web. */
function pageOf(path: unknown) {
  const [, locale, rest] = typeof path === "string" ? (/^\/([a-z]{2})(\/.*)?$/.exec(path) ?? []) : [];
  if (!locale || !isLocale(locale)) return null;
  const page = pageKey((rest ?? "").replace(/\/$/, "")), known = publicPages.includes(page);
  return { locale, known, label: known ? page || "/" : /^\/[a-z0-9/-]{1,80}$/.test(page) ? page : "otras" };
}
const pick = <T extends string>(list: readonly T[], value: unknown) => list.find((item) => item === value);
/** De la web de origen solo se guarda el dominio, sin la página ni lo buscado. */
function sourceOf(referrer: unknown, ownHost: string) {
  const host = typeof referrer === "string" && URL.canParse(referrer) ? new URL(referrer).hostname.toLowerCase().replace(/^www\./, "") : "";
  return /^[a-z0-9.-]{3,80}$/.test(host) && host.includes(".") && host !== ownHost ? host : null;
}
function hour() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((part) => [part.type, part.value]));
  return `${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday)} ${Number(parts.hour)}`;
}

/** Traduce un aviso del navegador a sumas. Lo que no se reconoce no cuenta. */
function read(event: Record<string, unknown>, { agent, country, ownHost }: Context): Entry[] {
  const device = isTv(agent) ? "tele" : pick(devices, event.device);
  if (event.type === "action") return typeof event.name === "string" && Object.hasOwn(actions, event.name) ? [["action", event.name]] : [];
  const page = pageOf(event.path);
  if (!page) return [];
  if (event.type === "view") {
    if (!page.known) return [["missing", page.label]];
    const source = sourceOf(event.referrer, ownHost), campaign = typeof event.campaign === "string" && /^[\p{L}\p{N} ._/-]{1,80}$/u.test(event.campaign) ? event.campaign.toLowerCase() : null;
    const entries: Entry[] = [["visit", page.label], ["hour", hour()]];
    if (event.entry === true) entries.push(["entry", page.label], ["language", page.locale], ["browser", browserOf(agent)], ["system", systemOf(agent)], ["country", country ?? "??"], ["source", source ?? "directo"], ...(device ? [["device", device] as Entry] : []), ...(campaign ? [["campaign", campaign] as Entry] : []));
    return entries;
  }
  if (!page.known) return [];
  if (event.type === "leave") {
    const seconds = Math.round(Number(event.seconds));
    return seconds >= 0 ? [["left", page.label], ["stay", page.label, Math.min(seconds, MAX_SECONDS)], ...(event.end === true ? [["end", page.label] as Entry] : [])] : [];
  }
  const name = pick(vitals, event.name), rating = pick(ratings, event.rating);
  if (event.type === "vital" && name && rating) return [["vital", `${name} ${device ?? "pc"} ${rating}`]];
  // Del error solo se guardan el tipo y la página. El mensaje podría llevar datos de la persona.
  if (event.type === "error" && typeof event.name === "string" && /^[A-Za-z]{3,40}$/.test(event.name)) return [["error", `${event.name} · ${page.label}`]];
  return [];
}

/** Suma los avisos de un navegador. Devuelve cuántos se han reconocido. */
export async function recordEvents(events: unknown[], context: Context) {
  const known = events.map((event) => (event && typeof event === "object" ? read(event as Record<string, unknown>, context) : [])).filter((entries) => entries.length);
  await add(known.flat().filter(([, , amount = 1]) => amount > 0));
  return known.length;
}
export const recordDownload = (version: string) => add([["download", version]]);
