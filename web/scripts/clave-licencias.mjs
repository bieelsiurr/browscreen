/* Clave que firma las licencias.
   node scripts/clave-licencias.mjs           clave pública en uso: LICENSE_PRIVATE_KEY o la local de .data
   node scripts/clave-licencias.mjs --nueva   par nuevo para producción. La privada solo se muestra una vez. */
import { createPrivateKey, createPublicKey, generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const pem = (key, type) => key.export({ type, format: "pem" }).toString();
if (process.argv.includes("--nueva")) {
  const pair = generateKeyPairSync("ed25519");
  console.log(`LICENSE_PRIVATE_KEY=${Buffer.from(pem(pair.privateKey, "pkcs8")).toString("base64")}\n\n${pem(pair.publicKey, "spki")}`);
} else {
  const saved = process.env.LICENSE_PRIVATE_KEY?.trim(), folder = path.resolve(import.meta.dirname, "..", process.env.BROWSCREEN_DATA_DIR || ".data"), file = path.join(folder, "clave-licencias.pem");
  if (!saved && !existsSync(file)) { mkdirSync(folder, { recursive: true }); writeFileSync(file, pem(generateKeyPairSync("ed25519").privateKey, "pkcs8"), { mode: 0o600 }); }
  const key = saved ? (saved.includes("BEGIN") ? saved.replaceAll("\\n", "\n") : Buffer.from(saved, "base64").toString()) : readFileSync(file);
  console.log(pem(createPublicKey(createPrivateKey(key)), "spki"));
}
