"use server";
import { and, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { features } from "@/config/features";
import { isLocale, type Locale } from "@/i18n/config";
import { getAuth, localLinks } from "@/server/auth";
import { askChange, spendChange } from "@/server/auth/changeEmail";
import * as steps from "@/server/auth/twoFactor";
import { requireViewer } from "@/server/auth/viewer";
import { getDb } from "@/server/db";
import { report, session, user } from "@/server/db/schema";
import { approve, cleanCode, removeDevice } from "@/server/licenses";
import { href } from "@/i18n/languagePath";

// Las acciones son direcciones públicas: cada una comprueba la sesión y lo que recibe.
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const language = (form: FormData): Locale => { const value = text(form, "locale"); return isLocale(value) ? value : "es"; };

export async function localLink(email: string) {
  return features.local && typeof email === "string" ? (localLinks.get(email.trim().toLowerCase()) ?? null) : null;
}
export async function signOut(form: FormData) {
  await (await getAuth()).api.signOut({ headers: await headers() });
  redirect(`/${language(form)}`);
}
export async function saveName(form: FormData) {
  const locale = language(form), viewer = await requireViewer(locale);
  await (await getDb()).update(user).set({ name: text(form, "name").slice(0, 80), updatedAt: new Date() }).where(eq(user.id, viewer.id));
  redirect(href(locale, `/cuenta?aviso=guardado`));
}
export async function closeOthers(form: FormData) {
  const locale = language(form), viewer = await requireViewer(locale);
  await (await getDb()).delete(session).where(and(eq(session.userId, viewer.id), ne(session.id, viewer.sessionId)));
  redirect(href(locale, `/cuenta?aviso=cerradas#sesiones`));
}
export async function removeAccount(form: FormData) {
  const locale = language(form), viewer = await requireViewer(locale);
  if (text(form, "confirm").toLowerCase() !== viewer.email.toLowerCase()) redirect(href(locale, `/cuenta?aviso=distinto#borrar`));
  await (await getAuth()).api.signOut({ headers: await headers() });
  const db = await getDb();
  await db.delete(report).where(eq(report.email, viewer.email.toLowerCase()));
  await db.delete(user).where(eq(user.id, viewer.id));
  redirect(href(locale, `/entrar?aviso=borrada`));
}

/* Cambio de correo. La confirmación vale sin sesión: quien tiene el enlace tiene el buzón. */
export async function askEmail(to: string, locale: string) { return askChange(await requireViewer("es"), String(to), isLocale(locale) ? locale : "es"); }
export async function confirmEmail(token: string, locale: string) { return spendChange(String(token), isLocale(locale) ? locale : "es"); }

/* Verificación en dos pasos. Quitarla o renovar los códigos pide siempre un código. */
export async function startTwoFactor() { await requireViewer("es"); return steps.prepare(); }
export async function confirmTwoFactor(code: string) { const viewer = await requireViewer("es"); return steps.confirm(viewer.id, String(code)); }
export async function stopTwoFactor(code: string) { const viewer = await requireViewer("es"); return steps.turnOff(viewer.id, String(code)); }
export async function renewBackupCodes(code: string) { const viewer = await requireViewer("es"); return steps.renewCodes(viewer.id, String(code)); }

export async function activateDevice(form: FormData) {
  const locale = language(form), code = cleanCode(text(form, "code"));
  if (!features.licenses || !code) redirect(href(locale, `/activar?aviso=expired`));
  const viewer = await requireViewer(locale, `activar?codigo=${code}`), result = await approve(viewer.id, code);
  redirect(href(locale, `/activar?aviso=${result}${result === "full" ? `&codigo=${code}` : ""}`));
}
export async function dropDevice(form: FormData) {
  const locale = language(form), viewer = await requireViewer(locale), code = cleanCode(text(form, "code"));
  await removeDevice(viewer.id, text(form, "id"));
  revalidatePath(href(locale, "/cuenta"));
  redirect(code ? href(locale, `/activar?codigo=${code}`) : href(locale, "/cuenta#equipos"));
}
