import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { features } from "@/config/features";
import { getAuth } from "./index";
import { isAdmin } from "./roles";
import { isLocale } from "@/i18n/config";
import { href } from "@/i18n/languagePath";

/** Persona con la sesión abierta. Se comprueba en la base de datos una vez por petición. */
export const getViewer = cache(async () => {
  if (!features.accounts) notFound();
  const found = await (await getAuth()).api.getSession({ headers: await headers() });
  if (!found) return null;
  const { user, session } = found;
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt, sessionId: session.id, admin: isAdmin(user), twoFactor: !!user.twoFactorEnabled };
});

export async function requireViewer(locale: string, back = "cuenta") {
  const lang = isLocale(locale) ? locale : "es";
  return (await getViewer()) ?? redirect(`${href(lang, "/entrar")}?volver=${encodeURIComponent(href(lang, `/${back}`))}`);
}

/** Solo Admin, con la verificación en dos pasos puesta: el correo no basta. A los demás se les responde como si la página no existiera. */
export async function requireAdmin() {
  const viewer = await requireViewer("es", "admin");
  if (!viewer.admin) notFound();
  if (!viewer.twoFactor && !features.local) redirect("/es/cuenta?aviso=protege#seguridad");
  return viewer;
}

export { safeBack } from "./back";
