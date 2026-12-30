import "server-only";
import { randomUUID } from "node:crypto";
import { desc, eq, lt } from "drizzle-orm";
import { requireAdmin } from "@/server/auth/viewer";
import { getDb } from "@/server/db";
import { audit, user } from "@/server/db/schema";

export const auditNames = { gift: "Diste PRO", ungift: "Quitaste PRO", signout: "Cerraste las sesiones", invite: "Enviaste invitaciones", close: "Resolviste un informe", reopen: "Reabriste un informe", delete: "Borraste un informe", export: "Exportaste datos" };
/** Apunta algo hecho desde el panel. Se borra a los dos años. No detiene la acción si falla. */
export async function note(action: keyof typeof auditNames, detail = "", userId: string | null = null) {
  try {
    const db = await getDb();
    await db.delete(audit).where(lt(audit.createdAt, new Date(Date.now() - 730 * 86_400_000)));
    await db.insert(audit).values({ id: randomUUID(), action, detail, userId });
  } catch (error) { console.error("Registro sin guardar:", error); }
}
export async function getAudit(limit = 30) {
  await requireAdmin();
  return (await getDb()).select({ id: audit.id, action: audit.action, detail: audit.detail, email: user.email, userId: audit.userId, createdAt: audit.createdAt }).from(audit).leftJoin(user, eq(user.id, audit.userId)).orderBy(desc(audit.createdAt)).limit(limit);
}
