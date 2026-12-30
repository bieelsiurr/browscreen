import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { isReserved, validName } from "@/config/names";
import { getDb } from "@/server/db";
import { link } from "@/server/db/schema";
import { findActivation } from "./index";

const octet = "(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)";
const local = new RegExp(`^(?:10\\.${octet}|192\\.168|172\\.(?:1[6-9]|2\\d|3[01]))\\.${octet}\\.${octet}:([1-9]\\d{3,4})$`);
/** Solo direcciones de una red privada. Así un enlace nunca lleva a otra web. */
export const isLocalAddress = (value: string) => { const port = Number(local.exec(value)?.[1]); return port >= 1024 && port <= 65535; };

const drop = async (activationId: string) => { await (await getDb()).delete(link).where(eq(link.activationId, activationId)); };

async function findLink(name: string) {
  const [found] = await (await getDb()).select({ activationId: link.activationId, address: link.address }).from(link).where(eq(link.name, name));
  return found ?? null;
}
export const openLink = async (name: string) => (validName(name) && !isReserved(name) ? (await findLink(name))?.address ?? null : null);

/** Lo llama la aplicación. Con nombre, lo elige; con el nombre vacío, lo quita; sin nombre, solo pone al día la dirección. */
export async function saveLink(secret: string, name: string | undefined, address: string) {
  const mine = await findActivation(secret);
  if (!mine) return { status: "removed" as const };
  if (name === "") { await drop(mine.id); return { status: "done" as const, name: "" }; }
  if (address && !isLocalAddress(address)) return { status: "network" as const };
  const db = await getDb(), next = { address: address || null, updatedAt: new Date() };
  if (name === undefined) {
    const [saved] = await db.update(link).set(next).where(eq(link.activationId, mine.id)).returning({ name: link.name });
    return { status: "done" as const, name: saved?.name ?? "" };
  }
  if (!validName(name)) return { status: "invalid" as const };
  if (isReserved(name)) return { status: "taken" as const };
  const owner = await findLink(name);
  if (owner && owner.activationId !== mine.id) return { status: "taken" as const };
  try {
    await db.insert(link).values({ activationId: mine.id, name, ...next }).onConflictDoUpdate({ target: link.activationId, set: { name, ...next } });
  } catch (error) {
    // Otra persona lo ha elegido en el mismo momento.
    const [other] = await db.select({ name: link.name }).from(link).where(and(eq(link.name, name), ne(link.activationId, mine.id)));
    if (other) return { status: "taken" as const };
    throw error;
  }
  return { status: "done" as const, name };
}
