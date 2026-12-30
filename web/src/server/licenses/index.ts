import "server-only";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { and, asc, count, eq, gt, lt, ne, sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { activation, licenseRequest, link, user } from "@/server/db/schema";
import { rights, signLicense } from "./token";

export const MAX_DEVICES = 3;
const MINUTE = 60_000, REQUEST_MINUTES = 30;
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");
const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join("").replace(/^(.{4})/, "$1-");
export const cleanCode = (value: unknown) => {
  const code = typeof value === "string" ? value.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(.{4})/, "$1-") : "";
  return /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) ? code : null;
};

/** La aplicación pide activarse y recibe el código que la persona confirma en la web. */
export async function openRequest(secret: string, device: string, name: string) {
  const db = await getDb(), expiresAt = new Date(Date.now() + REQUEST_MINUTES * MINUTE), code = newCode();
  await db.delete(licenseRequest).where(lt(licenseRequest.expiresAt, new Date()));
  await db.insert(licenseRequest).values({ secretHash: hash(secret), code, device, name, expiresAt });
  return { code, expires: expiresAt.getTime() };
}
export async function findRequest(code: string) {
  return (await (await getDb()).select().from(licenseRequest).where(and(eq(licenseRequest.code, code), gt(licenseRequest.expiresAt, new Date()))))[0] ?? null;
}

/** Conecta un PC a la cuenta. */
export async function approve(userId: string, code: string): Promise<"done" | "expired" | "full"> {
  return (await getDb()).transaction(async (tx) => {
    // Bloquea la cuenta, para que dos activaciones a la vez no pasen del límite.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    const [request] = await tx.select().from(licenseRequest).where(and(eq(licenseRequest.code, code), gt(licenseRequest.expiresAt, new Date()))).for("update");
    if (!request) return "expired";
    const [{ others }] = await tx.select({ others: count() }).from(activation).where(and(eq(activation.userId, userId), ne(activation.device, request.device)));
    if (others >= MAX_DEVICES) return "full";
    await tx.insert(activation).values({ id: randomUUID(), userId, device: request.device, name: request.name, secretHash: request.secretHash })
      .onConflictDoUpdate({ target: [activation.userId, activation.device], set: { name: request.name, secretHash: request.secretHash, seenAt: new Date() } });
    await tx.delete(licenseRequest).where(eq(licenseRequest.secretHash, request.secretHash));
    return "done";
  });
}

export const findActivation = async (secret: string) => (await (await getDb()).select().from(activation).where(eq(activation.secretHash, hash(secret))))[0] ?? null;

/** Estado para la aplicación. Todas las cuentas reciben el mismo comprobante, sin fecha de fin. */
export async function checkLicense(secret: string) {
  const db = await getDb(), secretHash = hash(secret);
  const mine = await findActivation(secret);
  if (!mine) {
    const [request] = await db.select().from(licenseRequest).where(and(eq(licenseRequest.secretHash, secretHash), gt(licenseRequest.expiresAt, new Date())));
    return { status: request ? ("pending" as const) : ("removed" as const) };
  }
  await db.update(activation).set({ seenAt: sql`now()` }).where(eq(activation.id, mine.id));
  const [named] = await db.select({ name: link.name }).from(link).where(eq(link.activationId, mine.id));
  return { status: "active" as const, link: named?.name ?? "", license: signLicense({ v: 1, product: "browscreen", id: mine.id, device: mine.device, plan: "once", expires: null, rights, issued: Date.now() }) };
}
export async function release(secret: string) { await (await getDb()).delete(activation).where(eq(activation.secretHash, hash(secret))); }

export const getDevices = async (userId: string) => (await getDb()).select({ id: activation.id, name: activation.name, createdAt: activation.createdAt, seenAt: activation.seenAt, link: link.name, address: link.address }).from(activation).leftJoin(link, eq(link.activationId, activation.id)).where(eq(activation.userId, userId)).orderBy(asc(activation.createdAt));
export async function removeDevice(userId: string, id: string) { await (await getDb()).delete(activation).where(and(eq(activation.id, id), eq(activation.userId, userId))); }
