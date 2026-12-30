import "server-only";
import { and, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { renderSVG } from "uqr";
import { getDb } from "@/server/db";
import { session, twoFactor } from "@/server/db/schema";
import { getAuth } from "./index";

const TRIES = 10, WAIT = "15 minutes";
export type CodeResult = "ok" | "wrong" | "locked";

/** Cuenta el intento antes de mirar el código, para que muchos a la vez no se salten el límite. Lo comparte con la entrada. */
async function countTry(userId: string) {
  const count = sql`case when ${twoFactor.lockedUntil} is null then ${twoFactor.failedVerificationCount} + 1 else 1 end`;
  const rows = await (await getDb()).update(twoFactor)
    .set({ failedVerificationCount: count, lockedUntil: sql`case when ${count} >= ${TRIES} then now() + ${WAIT}::interval else null end` })
    .where(and(eq(twoFactor.userId, userId), or(isNull(twoFactor.lockedUntil), lte(twoFactor.lockedUntil, sql`now()`)))).returning({ id: twoFactor.id });
  return rows.length > 0;
}

/** Comprueba el código de la aplicación o uno de respaldo, que se gasta. */
export async function checkCode(userId: string, value: string): Promise<CodeResult> {
  const code = value.replace(/\s/g, ""), totp = /^\d{6}$/.test(code);
  if (!totp && !/^[A-Za-z0-9]{5}-[A-Za-z0-9]{5}$/.test(code)) return "wrong";
  if (!(await countTry(userId))) return "locked";
  const { api } = await getAuth(), request = { headers: await headers(), body: { code } };
  try { await (totp ? api.verifyTOTP(request) : api.verifyBackupCode(request)); } catch { return "wrong"; }
  await (await getDb()).update(twoFactor).set({ failedVerificationCount: 0, lockedUntil: null }).where(eq(twoFactor.userId, userId));
  return "ok";
}

/** Crea una clave nueva sin activarla. Devuelve null si ya hay una activa. */
export async function prepare() {
  const found = await (await getAuth()).api.enableTwoFactor({ headers: await headers(), body: { method: "totp" } }).catch(() => null);
  if (!found || found.method !== "totp") return null;
  return { qr: renderSVG(found.totpURI, { border: 2 }), key: new URL(found.totpURI).searchParams.get("secret") ?? "", codes: found.backupCodes };
}
/** Activa la clave si el código es bueno y cierra las demás sesiones, que entraron sin él. */
export async function confirm(userId: string, code: string): Promise<CodeResult> {
  if (!/^\d{6}$/.test(code.replace(/\s/g, ""))) return "wrong";
  const db = await getDb(), before = await db.select({ id: session.id }).from(session).where(eq(session.userId, userId));
  const result = await checkCode(userId, code);
  if (result === "ok" && before.length) await db.delete(session).where(inArray(session.id, before.map((item) => item.id)));
  return result;
}
export async function turnOff(userId: string, code: string): Promise<CodeResult> {
  const result = await checkCode(userId, code);
  if (result === "ok") await (await getAuth()).api.disableTwoFactor({ headers: await headers(), body: {} });
  return result;
}
export async function renewCodes(userId: string, code: string) {
  const result = await checkCode(userId, code);
  return { result, codes: result === "ok" ? (await (await getAuth()).api.generateBackupCodes({ headers: await headers(), body: {} })).backupCodes : undefined };
}
