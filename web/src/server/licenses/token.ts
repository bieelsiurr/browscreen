import "server-only";
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { features } from "@/config/features";
import { dataDir } from "@/server/env";

/** La aplicación solo mira «link». Los demás los piden las versiones anteriores a la 0.4.37, donde eran de pago, y así también quedan libres. */
export const rights = ["port", "image", "scenes", "link", "deck"] as const;
export type License = { v: 1; product: "browscreen"; id: string; device: string; plan: "month" | "year" | "once"; rights: readonly string[]; issued: number; expires: number | null };

function privateKey() {
  const saved = process.env.LICENSE_PRIVATE_KEY?.trim();
  if (saved) return createPrivateKey(saved.includes("BEGIN") ? saved.replaceAll("\\n", "\n") : Buffer.from(saved, "base64").toString());
  if (!features.local) throw new Error("Falta LICENSE_PRIVATE_KEY");
  // Clave solo para este equipo. Si se borra, la aplicación deja de reconocer las licencias locales.
  const file = path.join(dataDir(), "clave-licencias.pem");
  if (!existsSync(file)) { mkdirSync(dataDir(), { recursive: true }); writeFileSync(file, generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 }); }
  return createPrivateKey(readFileSync(file));
}

/** Comprobante firmado. La aplicación lo valida sin conexión con la clave pública. */
export function signLicense(license: License) {
  const key = privateKey();
  if (key.asymmetricKeyType !== "ed25519") throw new Error("LICENSE_PRIVATE_KEY tiene que ser Ed25519");
  const payload = Buffer.from(JSON.stringify(license));
  return `${payload.toString("base64url")}.${sign(null, payload, key).toString("base64url")}`;
}
export const publicKey = () => createPublicKey(privateKey()).export({ type: "spki", format: "pem" }).toString();
