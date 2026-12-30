import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, count, eq, gt, like, lt } from "drizzle-orm";
import { features } from "@/config/features";
import type { Locale } from "@/i18n/config";
import { texts } from "@/i18n";
import { getDb } from "@/server/db";
import { user, verification } from "@/server/db/schema";
import { baseUrl } from "@/server/env";
import { sendMail } from "@/server/mail";
import { href } from "@/i18n/languagePath";

const MINUTES = 15, MAX_MAILS = 5;
type Step = "old" | "new";
type Change = { step: Step; userId: string; from: string; to: string };
export type ChangeResult = "sent" | "bad" | "same" | "slow";

const mark = (token: string) => `correo:${createHash("sha256").update(token).digest("hex")}`;
const read = (value: string) => JSON.parse(value) as Change;
export const cleanEmail = (value: string) => { const email = value.trim().toLowerCase(); return email.length <= 200 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(email) ? email : null; };

/** Crea el enlace y lo envía. En local lo devuelve, porque no sale ningún correo. */
async function send(change: Change, locale: Locale) {
  const db = await getDb(), token = randomBytes(32).toString("base64url"), t = texts(locale).email, mail = change.step === "old" ? t.mailOld : t.mailNew;
  await db.delete(verification).where(and(like(verification.identifier, "correo:%"), lt(verification.expiresAt, new Date())));
  await db.insert(verification).values({ id: randomUUID(), identifier: mark(token), value: JSON.stringify(change), expiresAt: new Date(Date.now() + MINUTES * 60_000) });
  const link = `${baseUrl()}${href(locale, "/cuenta/correo")}?t=${token}`;
  if (features.local) return link;
  const text = mail.text.replace("{to}", change.to);
  await sendMail({
    to: change.step === "old" ? change.from : change.to, subject: mail.subject, text: `${text}\n\n${link}\n\n${t.ignore}`,
    html: `<p>${text.replaceAll("&", "&amp;")}</p><p><a href="${link}">${mail.button}</a></p><p>${t.ignore}</p>`,
  });
  return null;
}

/** Primer paso: pide permiso en el correo de siempre. */
export async function askChange(person: { id: string; email: string }, value: string, locale: Locale): Promise<{ result: ChangeResult; link?: string | null }> {
  const to = cleanEmail(value), from = person.email.toLowerCase();
  if (!to) return { result: "bad" };
  if (to === from) return { result: "same" };
  const mine = like(verification.value, `%"userId":"${person.id}"%`), db = await getDb();
  const [{ sent }] = await db.select({ sent: count() }).from(verification).where(and(like(verification.identifier, "correo:%"), mine, gt(verification.expiresAt, new Date())));
  if (sent >= MAX_MAILS) return { result: "slow" };
  return { result: "sent", link: await send({ step: "old", userId: person.id, from, to }, locale) };
}

/** Lo que hay detrás de un enlace, sin gastarlo. */
export async function findChange(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const [row] = await (await getDb()).select().from(verification).where(and(eq(verification.identifier, mark(token)), gt(verification.expiresAt, new Date())));
  return row ? read(row.value) : null;
}

/** Gasta el enlace. El del correo antiguo da permiso y envía otro al nuevo. Con ese, que demuestra que la dirección es suya, se cambia. */
export async function spendChange(token: string, locale: Locale): Promise<{ result: "next" | "done" | "taken" | "expired"; link?: string | null }> {
  const db = await getDb();
  const [row] = await db.delete(verification).where(and(eq(verification.identifier, mark(token)), gt(verification.expiresAt, new Date()))).returning();
  if (!row) return { result: "expired" };
  const change = read(row.value), [person] = await db.select().from(user).where(eq(user.id, change.userId));
  if (!person || person.email.toLowerCase() !== change.from) return { result: "expired" };
  if (change.step === "old") return { result: "next", link: await send({ ...change, step: "new" }, locale) };

  const [other] = await db.select({ id: user.id }).from(user).where(eq(user.email, change.to));
  if (other) return { result: "taken" };
  // La columna es única: si dos cuentas llegan a la vez, la segunda falla aquí.
  const saved = await db.update(user).set({ email: change.to, emailVerified: true, updatedAt: new Date() }).where(and(eq(user.id, person.id), eq(user.email, person.email))).returning({ id: user.id }).catch(() => []);
  if (!saved.length) return { result: "taken" };
  await db.delete(verification).where(and(like(verification.identifier, "correo:%"), like(verification.value, `%"userId":"${person.id}"%`)));
  return { result: "done" };
}
