import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db";
import { user } from "@/server/db/schema";
import { findActivation, getDevices, MAX_DEVICES, removeDevice } from "./index";

/** Lo que la aplicación enseña de la cuenta. Desde ella solo se cambia el nombre y se quitan otros PC: el correo y la seguridad se cambian en la web, con sesión. */
export async function appAccount(secret: string, change: { name?: string; remove?: string }) {
  const mine = await findActivation(secret);
  if (!mine) return { status: "removed" as const };
  const db = await getDb();
  if (change.name !== undefined) await db.update(user).set({ name: change.name.trim().slice(0, 80), updatedAt: new Date() }).where(eq(user.id, mine.userId));
  // El propio PC se quita con «baja», para que la aplicación borre también su licencia.
  if (change.remove && change.remove !== mine.id) await removeDevice(mine.userId, change.remove);
  const [[person], devices] = await Promise.all([db.select().from(user).where(eq(user.id, mine.userId)), getDevices(mine.userId)]);
  if (!person) return { status: "removed" as const };
  return {
    status: "done" as const, email: person.email, name: person.name,
    // Todo es gratis. Las versiones anteriores a la 0.4.37 aún leen el plan.
    pro: true, plan: "once", renews: null, cancelling: false, overdue: false, trial: false, offer: 0,
    max: MAX_DEVICES, devices: devices.map((item) => ({ id: item.id, name: item.name, seen: item.seenAt.getTime(), own: item.id === mine.id })),
  };
}
