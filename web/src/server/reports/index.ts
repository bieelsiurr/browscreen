import "server-only";
import { and, count, desc, eq, gt, ilike, isNotNull, isNull, lt, or } from "drizzle-orm";
import type { Locale } from "@/i18n/config";
import { note } from "@/server/admin/audit";
import { requireAdmin } from "@/server/auth/viewer";
import { getDb } from "@/server/db";
import { report } from "@/server/db/schema";

const DAY = 86_400_000, DAILY = 300, SHOWN = 50;
type NewReport = { id: string; message: string; email: string | null; details: string; version: string; locale: Locale };

/** Guarda un informe de la aplicación. Repetir el envío no lo duplica. False si hoy ya han llegado demasiados. */
export async function saveReport(entry: NewReport) {
  const db = await getDb(), now = Date.now();
  await db.delete(report).where(lt(report.createdAt, new Date(now - 365 * DAY)));
  const [today] = await db.select({ total: count() }).from(report).where(gt(report.createdAt, new Date(now - DAY)));
  if (today.total >= DAILY) return false;
  await db.insert(report).values(entry).onConflictDoNothing();
  return true;
}

/* Solo para Admin. */
export async function countOpen() {
  await requireAdmin();
  return (await (await getDb()).select({ total: count() }).from(report).where(isNull(report.closedAt)))[0].total;
}
export async function getReports(closed: boolean, query = "", version = "") {
  await requireAdmin();
  const db = await getDb();
  const like = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const [rows, [totals], versions] = await Promise.all([
    db.select().from(report).where(and(closed ? isNotNull(report.closedAt) : isNull(report.closedAt), query ? or(ilike(report.message, like), ilike(report.email, like), ilike(report.details, like)) : undefined, version ? eq(report.version, version) : undefined)).orderBy(desc(report.createdAt)).limit(SHOWN),
    db.select({ all: count(), closed: count(report.closedAt) }).from(report),
    db.select({ version: report.version, total: count() }).from(report).where(isNull(report.closedAt)).groupBy(report.version).orderBy(desc(count())).limit(12),
  ]);
  return { rows, open: totals.all - totals.closed, closed: totals.closed, versions, more: rows.length === SHOWN };
}
export async function closeReport(id: string, closed: boolean) {
  await requireAdmin();
  await (await getDb()).update(report).set({ closedAt: closed ? new Date() : null }).where(eq(report.id, id));
  await note(closed ? "close" : "reopen");
}
/** Solo se borran los resueltos, para no perder uno sin leer. */
export async function deleteReport(id: string) {
  await requireAdmin();
  await (await getDb()).delete(report).where(and(eq(report.id, id), isNotNull(report.closedAt)));
  await note("delete");
}
