import "server-only";
import { and, count, desc, eq, gte, ilike, max, or, sql } from "drizzle-orm";
import { requireAdmin } from "@/server/auth/viewer";
import { roleOf } from "@/server/auth/roles";
import { getDb } from "@/server/db";
import { activation, report, session, user } from "@/server/db/schema";
import { note } from "./audit";

const PAGE = 25;
export const groups = { todas: "Todas", equipos: "Con la app", nuevas: "Esta semana" };
export type Group = keyof typeof groups;
const devices = sql<number>`(select count(*)::int from ${activation} where ${eq(activation.userId, user.id)})`;
const columns = { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt, emailVerified: user.emailVerified, twoFactor: user.twoFactorEnabled, devices };
const only = (group: Group) => ({ todas: undefined, equipos: sql`${devices} > 0`, nuevas: gte(user.createdAt, new Date(Date.now() - 7 * 86_400_000)) })[group];

export async function findAccounts(query: string, page: number, group: Group = "todas", size = PAGE) {
  await requireAdmin();
  const db = await getDb(), like = `%${query.replace(/[\\%_]/g, "\\$&")}%`, where = and(query ? or(ilike(user.email, like), ilike(user.name, like)) : undefined, only(group));
  const [rows, [all]] = await Promise.all([
    db.select(columns).from(user).where(where).orderBy(desc(user.createdAt), desc(user.id)).limit(size + 1).offset((page - 1) * size),
    db.select({ total: count() }).from(user).where(where),
  ]);
  return { rows: rows.slice(0, size).map((row) => ({ ...row, role: roleOf(row) })), more: rows.length > size, total: all.total };
}

/** Ficha de una cuenta. Nunca lee claves, sesiones completas ni enlaces de acceso. */
export async function getPerson(id: string) {
  await requireAdmin();
  const db = await getDb(), [found] = await db.select(columns).from(user).where(eq(user.id, id));
  if (!found) return null;
  const [[sessions], machines, reports] = await Promise.all([
    db.select({ total: count(), last: max(session.updatedAt) }).from(session).where(eq(session.userId, id)),
    db.select({ id: activation.id, name: activation.name, seenAt: activation.seenAt, createdAt: activation.createdAt }).from(activation).where(eq(activation.userId, id)).orderBy(desc(activation.seenAt)),
    db.select({ id: report.id, message: report.message, createdAt: report.createdAt, closedAt: report.closedAt }).from(report).where(eq(report.email, found.email.toLowerCase())).orderBy(desc(report.createdAt)).limit(20),
  ]);
  return { ...found, role: roleOf(found), sessions, machines, reports };
}
/** Cierra sus sesiones en la web. Para quien ha perdido un equipo. */
export async function endSessions(id: string) {
  await requireAdmin();
  const gone = await (await getDb()).delete(session).where(eq(session.userId, id)).returning({ id: session.id });
  await note("signout", `${gone.length}`, id);
}
/** PC con la aplicación y la cuenta abierta que han dado señales hace poco. */
export async function getDevices() {
  await requireAdmin();
  const since = (days: number) => sql<number>`count(*) filter (where ${activation.seenAt} >= ${new Date(Date.now() - days * 86_400_000).toISOString()}::timestamptz)`.mapWith(Number);
  const [row] = await (await getDb()).select({ all: count(), week: since(7), month: since(30) }).from(activation);
  return row;
}
