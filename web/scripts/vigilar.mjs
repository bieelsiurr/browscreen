// Ejecutar fuera del servidor web. No envía mensajes ni registra direcciones o credenciales.
import { randomBytes } from "node:crypto";
import nodemailer from "nodemailer";

const base = process.env.NEXT_PUBLIC_SITE_URL;
const headers = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  ? { "x-vercel-protection-bypass": process.env.VERCEL_AUTOMATION_BYPASS_SECRET } : {};
const request = (path, options = {}) => fetch(new URL(path, base), {
  redirect: "error", signal: AbortSignal.timeout(12000), ...options, headers: { ...headers, ...options.headers },
});
const probes = {
  web: async () => {
    const response = await request("/es/ayuda");
    return response.ok && (await response.text()).includes('id="no-abre"');
  },
  correo: async () => {
    if (!process.env.SMTP_URL) return false;
    return nodemailer.createTransport({ url: process.env.SMTP_URL, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 }).verify();
  },
  licencias: async () => {
    const response = await request("/api/licencias/estado", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: randomBytes(32).toString("base64url") }),
    });
    return response.ok && (await response.json()).status === "removed";
  },
};
for (const [service, probe] of Object.entries(probes)) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(service)) continue;
  let ok = false;
  try { ok = await probe(); } catch { /* No exponer la configuración del proveedor en la alerta. */ }
  if (ok) console.log("OK", service);
  else { console.error("ALERTA", service); process.exitCode = 1; }
}
if (process.argv.slice(2).some(name => !Object.hasOwn(probes, name))) {
  console.error("Servicio desconocido");
  process.exitCode = 2;
}
