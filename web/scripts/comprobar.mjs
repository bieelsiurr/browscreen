/* Revisa la configuración antes de publicar. Nunca muestra claves.
   npm run comprobar                   formato de .env.local, sin conectarse
   npm run comprobar -- --conectar     además prueba la base de datos, el correo y la descarga. No envía correos
   node scripts/comprobar.mjs --desplegar   lo anterior y aplica las migraciones. Lo ejecuta Vercel en cada despliegue */
import { createPrivateKey } from "node:crypto";
import path from "node:path";

const deploy = process.argv.includes("--desplegar"), connect = deploy || process.argv.includes("--conectar");
const env = (key) => process.env[key]?.trim() || "";
const secrets = ["DATABASE_URL", "DATABASE_URL_DIRECT", "AUTH_SECRET", "SMTP_URL", "LICENSE_PRIVATE_KEY"].map(env).filter(Boolean);
for (const value of [...secrets]) if (URL.canParse(value)) { const { password } = new URL(value); if (password) secrets.push(password, decodeURIComponent(password)); }
const clean = (text) => secrets.reduce((all, secret) => all.replaceAll(secret, "[oculto]"), String(text));

let failed = 0;
const fail = (text) => { failed++; console.error(`FALLO  ${clean(text)}`); };
const warn = (text) => console.warn(`AVISO  ${clean(text)}`);
const pass = (text) => console.log(`BIEN   ${clean(text)}`);
const off = (text) => console.log(`-      ${text}`);
const parse = (value, protocols) => (URL.canParse(value) && protocols.includes(new URL(value).protocol) ? new URL(value) : null);
/** Un grupo de variables está entero, vacío o a medias. A medias es un fallo. */
function group(name, keys) {
  const missing = keys.filter((key) => !env(key));
  if (missing.length === keys.length) { off(`${name}: sin configurar`); return false; }
  if (missing.length) { fail(`${name}: faltan ${missing.join(", ")}`); return false; }
  return true;
}
const attempt = async (name, run) => { try { await run(); } catch (error) { fail(`${name}: ${error.message || error.code || error}`); } };

const published = env("SITE_PUBLISHED") === "true";
const site = parse(env("NEXT_PUBLIC_SITE_URL"), ["https:"]);
if (!site || site.origin !== env("NEXT_PUBLIC_SITE_URL")) fail("NEXT_PUBLIC_SITE_URL tiene que ser como https://browscreen.app, sin barra al final");
else pass(`Dirección: ${site.origin}`);
if (published) { if (env("TERMS_APPROVED") !== "true") fail("Para publicar falta TERMS_APPROVED"); else pass("Web pública e indexable"); if (["OWNER_NAME", "OWNER_ADDRESS", "OWNER_EMAIL"].some((key) => !env(key))) warn("El aviso legal no lleva los datos del titular"); }
else off("Sin publicar: los buscadores no la indexan. Para que nadie entre, protégela en Vercel");

// Base de datos
const database = parse(env("DATABASE_URL"), ["postgres:", "postgresql:"]), direct = parse(env("DATABASE_URL_DIRECT") || env("DATABASE_URL"), ["postgres:", "postgresql:"]);
if (!env("DATABASE_URL")) { if (env("DATABASE_URL_DIRECT")) fail("Falta DATABASE_URL"); else off("Base de datos: sin configurar"); }
else if (!database || !direct) fail("DATABASE_URL y DATABASE_URL_DIRECT tienen que ser direcciones de PostgreSQL");
else {
  if (direct.hostname.includes("-pooler")) fail("Las migraciones necesitan la dirección directa, sin -pooler, en DATABASE_URL_DIRECT");
  else if (database.hostname.replace("-pooler", "") !== direct.hostname || database.pathname !== direct.pathname) fail("DATABASE_URL y DATABASE_URL_DIRECT no son la misma base de datos");
  if (database.hostname.endsWith(".neon.tech")) {
    if (!database.hostname.includes("-pooler")) warn("En Neon, usa en DATABASE_URL la dirección con -pooler");
    if (!database.hostname.includes("eu-central-1")) warn("La base de datos no está en Fráncfort, como la web");
  }
}

// Cuentas y licencias
const accounts = group("Cuentas", ["AUTH_SECRET", "SMTP_URL", "MAIL_FROM", "ADMIN_EMAIL"]), smtp = parse(env("SMTP_URL"), ["smtp:", "smtps:"]);
if (accounts) {
  if (!database) fail("Las cuentas necesitan la base de datos");
  if (env("AUTH_SECRET").length < 32) fail("AUTH_SECRET necesita al menos 32 caracteres");
  if (!smtp) fail("SMTP_URL tiene que empezar por smtps:// o smtp://");
  else if (smtp.port === "25") fail("Vercel bloquea el puerto 25. Usa el 465 o el 587");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(env("ADMIN_EMAIL"))) fail("ADMIN_EMAIL no es un correo");
  if (!/[^@\s<]+@[^@\s>]+\.[^@\s>]+>?$/.test(env("MAIL_FROM"))) fail("MAIL_FROM no tiene un correo");
}
if (!env("LICENSE_PRIVATE_KEY")) off("Licencias: sin configurar");
else await attempt("LICENSE_PRIVATE_KEY", () => {
  const saved = env("LICENSE_PRIVATE_KEY"), key = createPrivateKey(saved.includes("BEGIN") ? saved.replaceAll("\\n", "\n") : Buffer.from(saved, "base64").toString());
  if (key.asymmetricKeyType !== "ed25519") throw new Error("no es una clave Ed25519");
  if (!accounts) throw new Error("las licencias necesitan las cuentas");
  pass("Clave de licencias");
});

// Descarga
const release = parse(env("RELEASE_URL"), ["https:"]);
if (!env("RELEASE_URL")) off("Descarga: sin configurar");
else if (!release) fail("RELEASE_URL tiene que empezar por https://");
else if (!/^[0-9a-f]{64}$/i.test(env("RELEASE_SHA256"))) fail("RELEASE_SHA256 tiene que ser una huella de 64 caracteres");

if (connect && !failed) {
  if (database) await attempt("Base de datos", async () => {
    const { Client } = (await import("pg")).default, client = new Client({ connectionString: (deploy ? direct : database).href, connectionTimeoutMillis: 15_000 });
    await client.connect();
    try {
      if (!deploy) { await client.query("select 1"); return pass("Base de datos: conecta"); }
      const [{ drizzle }, { migrate }] = await Promise.all([import("drizzle-orm/node-postgres"), import("drizzle-orm/node-postgres/migrator")]);
      // Dos despliegues a la vez esperan turno.
      await client.query("select pg_advisory_lock(7421)");
      await migrate(drizzle(client), { migrationsFolder: path.resolve(import.meta.dirname, "../drizzle") });
      pass("Base de datos: conecta y está al día");
    } finally { await client.end(); }
  });
  if (accounts) await attempt("Correo", async () => {
    const { default: nodemailer } = await import("nodemailer");
    await nodemailer.createTransport({ url: smtp.href, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 }).verify();
    pass("Correo: conecta y acepta la clave. No se ha enviado nada");
  });
  if (release) await attempt("Descarga", async () => {
    const response = await fetch(release, { method: "HEAD", signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`responde ${response.status}`);
    pass(`Descarga: disponible, ${Math.round(Number(response.headers.get("content-length")) / 1e6)} MB`);
  });
}
console.log(failed ? `\n${failed} por corregir. No se publica nada.` : "\nConfiguración correcta.");
process.exitCode = failed ? 1 : 0;
