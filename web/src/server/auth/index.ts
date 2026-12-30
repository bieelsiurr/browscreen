import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { after } from "next/server";
import { magicLink } from "better-auth/plugins/magic-link";
import { and, count, gt, sql } from "drizzle-orm";
import { features } from "@/config/features";
import { isLocale, defaultLocale } from "@/i18n/config";
import { texts } from "@/i18n";
import { getDb, type Db } from "@/server/db";
import * as schema from "@/server/db/schema";
import { adminEmail, authSecret, baseUrl } from "@/server/env";
import { sendMail } from "@/server/mail";
import { closedPaths, secondStep } from "./secondStep";
import { href } from "@/i18n/languagePath";

const MINUTES = 15, MAX_MAILS = 5;
const local = globalThis as unknown as { browscreenLinks?: Map<string, string> };
/** Últimos enlaces creados en local, donde no se envía correo. */
export const localLinks = (local.browscreenLinks ??= new Map());

async function sendLink(db: Db, email: string, url: string, token: string) {
  // Límite por dirección, para que nadie llene el buzón de otra persona.
  const value = JSON.stringify({ type: "magic-link", email }).toLowerCase();
  const [{ sent }] = await db.select({ sent: count() }).from(schema.verification)
    .where(and(sql`lower(${schema.verification.value}) = ${value}`, gt(schema.verification.createdAt, new Date(Date.now() - MINUTES * 60_000))));
  if (sent > MAX_MAILS) return;
  // Con el registro cerrado solo entra quien ya tiene cuenta. A los demás se les responde igual.
  if (!features.signup && email.toLowerCase() !== adminEmail()) {
    const [known] = await db.select({ id: schema.user.id }).from(schema.user).where(sql`lower(${schema.user.email}) = ${email.toLowerCase()}`);
    if (!known) return;
  }

  const back = new URL(url).searchParams.get("callbackURL") ?? "";
  const first = new URL(back, baseUrl()).pathname.split("/")[1], locale = isLocale(first) ? first : defaultLocale;
  // El correo lleva a una página con un botón. Así un antivirus que abra el enlace no lo gasta.
  const link = `${baseUrl()}${href(locale, "/entrar/confirmar")}?${new URLSearchParams({ token, volver: back })}`;
  if (features.local) { localLinks.set(email.toLowerCase(), link); return; }
  const t = texts(locale).login.mail;
  // Después de responder: lo que tarda el correo diría si la cuenta existe.
  const mail = {
    to: email, subject: t.subject, text: `${t.text}\n\n${link}\n\n${t.ignore}`,
    html: `<p>${t.text}</p><p><a href="${link.replaceAll("&", "&amp;")}">${t.button}</a></p><p>${t.ignore}</p>`,
  };
  after(() => sendMail(mail).catch((error) => console.error("Enlace de acceso sin enviar:", error instanceof Error ? error.message : "")));
}

const create = (db: Db) => betterAuth({
  appName: "Browscreen",
  baseURL: baseUrl(),
  secret: authSecret(),
  database: drizzleAdapter(db, { provider: "pg", schema }),
  disabledPaths: closedPaths,
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  // En memoria, porque la clave del límite incluye la IP y no queremos guardarla.
  rateLimit: { enabled: true, storage: "memory", window: 60, max: 60 },
  databaseHooks: { session: { create: { before: async (data) => ({ data: { ...data, ipAddress: null } }) } } },
  advanced: { cookiePrefix: "browscreen", ipAddress: { ipAddressHeaders: [process.env.IP_HEADER?.trim() || "x-forwarded-for"] } },
  telemetry: { enabled: false },
  plugins: [
    magicLink({ expiresIn: MINUTES * 60, storeToken: "hashed", sendMagicLink: ({ email, url, token }) => sendLink(db, email, url, token) }),
    ...secondStep(),
    nextCookies(),
  ],
});

const cache: { auth?: Promise<ReturnType<typeof create>> } = {};
export const getAuth = () => (cache.auth ??= getDb().then(create).catch((error) => { cache.auth = undefined; throw error; }));
