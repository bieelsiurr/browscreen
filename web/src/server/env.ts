import "server-only";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { features } from "@/config/features";
import { site } from "@/config/site";

export const dataDir = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.BROWSCREEN_DATA_DIR || ".data");
export const baseUrl = () => (features.local ? `http://localhost:${process.env.PORT || 3000}` : site.url);

/** Correo de la cuenta principal, que siempre es Admin. En local hay uno de prueba. */
export const adminEmail = () => (process.env.ADMIN_EMAIL?.trim() || (features.local ? "propietario@browscreen.test" : "")).toLowerCase();

export function authSecret() {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) {
    if (secret.length < 32) throw new Error("AUTH_SECRET necesita al menos 32 caracteres");
    return secret;
  }
  if (!features.local) throw new Error("Falta AUTH_SECRET");
  const file = path.join(dataDir(), "secreto");
  if (!existsSync(file)) { mkdirSync(dataDir(), { recursive: true }); writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 }); }
  return readFileSync(file, "utf8");
}
