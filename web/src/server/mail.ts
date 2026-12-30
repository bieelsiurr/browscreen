import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { and, count, eq, gt, like, lt } from "drizzle-orm";
import nodemailer from "nodemailer";
import { getDb } from "@/server/db";
import { verification } from "@/server/db/schema";
import { adminEmail, authSecret } from "@/server/env";

type Mail = { to: string; subject: string; text: string; html: string };
const DAY = 86_400_000, PER_ADDRESS = 10;
/** Resend deja enviar 100 al día gratis. Se para antes, para que al Admin siempre le quede sitio. */
const perDay = () => Number(process.env.MAIL_DAILY?.trim()) || 80;

/**
 * Tope de correos en 24 horas, por dirección y en total. Sin él, cualquiera llenaría un buzón ajeno o gastaría el cupo.
 * De la dirección solo se guarda una huella con clave, y un día. El Admin no cuenta para el total: si no, podrían dejarlo sin entrar.
 */
async function reserve(to: string) {
  const db = await getDb(), now = new Date(), address = to.trim().toLowerCase(), id = randomUUID();
  const mark = `envio:${createHmac("sha256", authSecret()).update(`envio:${address}`).digest("hex")}`;
  await db.delete(verification).where(and(like(verification.identifier, "envio:%"), lt(verification.expiresAt, now)));
  // Se apunta antes de contar: muchos a la vez no se saltan el tope.
  await db.insert(verification).values({ id, identifier: mark, value: "", expiresAt: new Date(now.getTime() + DAY) });
  const total = async (where: ReturnType<typeof eq>) => (await db.select({ sent: count() }).from(verification).where(and(where, gt(verification.expiresAt, now))))[0].sent;
  const admin = address === adminEmail(), full = (await total(eq(verification.identifier, mark))) > PER_ADDRESS * (admin ? 3 : 1) || (!admin && (await total(like(verification.identifier, "envio:%"))) > perDay());
  if (full) { await db.delete(verification).where(eq(verification.id, id)); throw new Error("Tope diario de correos"); }
}

/** Envía por cualquier proveedor que admita SMTP. */
export async function sendMail(mail: Mail) {
  const url = process.env.SMTP_URL?.trim(), from = process.env.MAIL_FROM?.trim();
  if (!url || !from) throw new Error("Falta SMTP_URL o MAIL_FROM");
  await reserve(mail.to);
  await nodemailer.createTransport({ url, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 }).sendMail({ from, ...mail });
}
