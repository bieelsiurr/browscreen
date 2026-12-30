import { eq } from "drizzle-orm";
import { features } from "@/config/features";
import { getViewer } from "@/server/auth/viewer";
import { getDevices } from "@/server/licenses";
import { getDb } from "@/server/db";
import { report, session, user } from "@/server/db/schema";

/** Copia de todo lo que guardamos de quien la pide. Sin las claves de sus sesiones. */
export async function GET() {
  if (!features.accounts) return new Response(null, { status: 404 });
  const viewer = await getViewer();
  if (!viewer) return new Response(null, { status: 401 });
  const db = await getDb();
  const [[profile], sessions, devices, reports] = await Promise.all([
    db.select().from(user).where(eq(user.id, viewer.id)),
    db.select({ userAgent: session.userAgent, createdAt: session.createdAt, expiresAt: session.expiresAt }).from(session).where(eq(session.userId, viewer.id)),
    getDevices(viewer.id),
    db.select({ message: report.message, details: report.details, version: report.version, createdAt: report.createdAt }).from(report).where(eq(report.email, viewer.email.toLowerCase())),
  ]);
  return new Response(JSON.stringify({ profile, sessions, devices, reports }, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="browscreen-datos.json"', "Cache-Control": "no-store" } });
}
