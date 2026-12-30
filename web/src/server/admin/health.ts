import "server-only";
import { sql } from "drizzle-orm";
import { features } from "@/config/features";
import { site } from "@/config/site";
import { isLive } from "@/server/admin/live";
import { requireAdmin } from "@/server/auth/viewer";
import { getDb } from "@/server/db";

export type Check = { ok: boolean; name: string; help: string };
/** Lo que pide la web para abrirse al público. Los nombres de las variables no son secretos; sus valores no se leen aquí. */
export const publishing = async (): Promise<Check[]> => { const live = await isLive(); return [
  { ok: !!(site.owner.name && site.owner.address && site.owner.email), name: "Datos del titular", help: "Recomendado, no impide abrir. Nombre, dirección y correo: OWNER_NAME, OWNER_ADDRESS y OWNER_EMAIL." },
  { ok: site.termsApproved || live, name: "Condiciones de uso revisadas", help: "Léelas y pon TERMS_APPROVED=true cuando te parezcan bien." },
  { ok: !!(site.release.url && site.release.sha256), name: "Instalador publicado", help: "Al poner RELEASE_URL y RELEASE_SHA256 en Vercel, la descarga se abre para todos." },
  { ok: live, name: "Web abierta", help: "SITE_PUBLISHED=true y quitar la protección en Vercel. Es el último paso." },
]; };
export const services = (): Check[] => [
  { ok: features.accounts, name: "Cuentas y correo", help: "Necesitan base de datos, AUTH_SECRET, SMTP_URL y MAIL_FROM." },
  { ok: features.signup, name: "Registro abierto", help: "Solo entran las cuentas que ya existen. Se abre con SIGNUP_OPEN=true." },
  { ok: features.licenses, name: "Licencias de la aplicación", help: "Falta LICENSE_PRIVATE_KEY." },
];
/** Cuánto tarda la base de datos en contestar, en milisegundos. Null si no responde. */
export async function pingDb() {
  await requireAdmin();
  try { const db = await getDb(), start = performance.now(); await db.execute(sql`select 1`); return Math.round(performance.now() - start); } catch (error) { console.error("La base de datos no responde:", error); return null; }
}
