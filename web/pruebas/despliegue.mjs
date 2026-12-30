/* Ensaya el despliegue en este equipo: comprobador, migraciones, compilación y arranque como en producción.
   PostgreSQL y el correo son falsos. No sale nada a internet. Uso: npm run test:despliegue */
import { spawn, spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const web = path.resolve(import.meta.dirname, ".."), port = 3112, base = `http://localhost:${port}`, site = "https://browscreen.test";
const tools = path.join(web, "../tests/browser-test"), { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const shell = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FALLO"} ${name} ${ok ? "" : extra}`); };
const listen = (server) => new Promise((done) => server.listen(0, "127.0.0.1", () => done(server.address().port)));

// Correo: guarda los mensajes en memoria.
const mails = [];
const smtp = net.createServer((socket) => {
  let data = false, text = ""; socket.on("error", () => {}); socket.write("220 prueba\r\n");
  socket.on("data", (chunk) => { text += chunk; for (;;) {
    if (data) { const end = text.indexOf("\r\n.\r\n"); if (end < 0) return; mails.push(text.slice(0, end)); text = text.slice(end + 5); data = false; socket.write("250 ok\r\n"); continue; }
    const end = text.indexOf("\r\n"); if (end < 0) return; const line = text.slice(0, end).toUpperCase(); text = text.slice(end + 2);
    if (line.startsWith("EHLO")) socket.write("250-prueba\r\n250 AUTH PLAIN\r\n"); else if (line.startsWith("AUTH")) socket.write("235 ok\r\n"); else if (line === "DATA") { data = true; socket.write("354 sigue\r\n"); } else if (line === "QUIT") socket.end("221 adios\r\n"); else socket.write("250 ok\r\n");
  } });
});
const database = await PGlite.create(), pg = new PGLiteSocketServer({ db: database, port: 0, host: "127.0.0.1", maxConnections: 5 });
await pg.start();
const mailPort = await listen(smtp), pgPort = pg.getServerConn().split(":").at(-1);

const env = {
  ...process.env, NEXT_PUBLIC_SITE_URL: site, SITE_PUBLISHED: "", RELEASE_URL: "", OWNER_NAME: "", OWNER_ADDRESS: "", OWNER_EMAIL: "", TERMS_APPROVED: "", DATABASE_POOL: "", IP_HEADER: "", BROWSCREEN_DATA_DIR: "", SIGNUP_OPEN: "", MAIL_DAILY: "",
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${pgPort}/postgres`, DATABASE_URL_DIRECT: "", AUTH_SECRET: "secreto-de-prueba-con-mas-de-32-caracteres", ADMIN_EMAIL: "propietario@browscreen.test",
  SMTP_URL: `smtp://proyecto:clavesecreta@127.0.0.1:${mailPort}`, MAIL_FROM: "Browscreen <hola@browscreen.test>",
  LICENSE_PRIVATE_KEY: Buffer.from(generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "pem" })).toString("base64"),
  NODE_ENV: "production", NEXT_DIST_DIR: ".next-pruebas/despliegue", VERCEL: "",
};
const run = (args, extra = {}) => new Promise((done) => { const child = spawn(process.execPath, args, { cwd: web, env: { ...env, ...extra } }); let out = ""; for (const pipe of [child.stdout, child.stderr]) pipe.on("data", (c) => (out += c)); child.on("exit", (code) => done({ code, out })); });
const reviewed = (extra, ...args) => run(["scripts/comprobar.mjs", ...args], extra);

/** Lo que intentaría alguien de fuera con la web abierta y el registro cerrado. */
async function safety(page) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), post = (route, body, extra = {}) => fetch(base + route, { method: "POST", headers: { "content-type": "application/json", origin: base, ...extra }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const before = mails.length, users = async () => (await database.query('select count(*)::int n from "user"')).rows[0].n, count = await users();
  const stranger = await post("/api/auth/sign-in/magic-link", { email: "nadie@browscreen.test", callbackURL: "/es/cuenta" }); await wait(800);
  check("con el registro cerrado, a un desconocido se le responde igual y no se envía nada", stranger.status === 200 && mails.length === before && await users() === count, `${stranger.status} ${mails.length - before}`);
  const list = await post("/api/lista", { email: "nadie@browscreen.test", receiver: "tv", locale: "es" }); check("la lista de espera ya no existe", list.status === 404, String(list.status));
  const closed = []; for (const [method, route] of [["POST", "update-user"], ["GET", "list-sessions"], ["GET", "get-session"], ["POST", "change-email"], ["POST", "delete-user"], ["POST", "sign-up/email"], ["GET", "sign-in/magic-link"], ["POST", "two-factor/disable"], ["GET", "ok"]])
    closed.push(await page.evaluate(([m, r]) => fetch(`/api/auth/${r}`, { method: m, headers: { "content-type": "application/json" }, ...(m === "POST" && { body: "{}" }) }).then((x) => x.status), [method, route]));
  check("la librería de cuentas solo responde a lo que usa la web, también con sesión", closed.every((status) => status === 404), closed.join());
  check("rechaza cuerpos enormes", (await post("/api/auth/sign-in/magic-link", { email: "x".repeat(5_000) })).status === 413 && (await post("/api/eventos", "x".repeat(200_000), { "user-agent": "Mozilla/5.0 Firefox/140.0" })).status === 400);
  const away = await page.evaluate(() => fetch("/api/auth/sign-in/magic-link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "propietario@browscreen.test", callbackURL: "https://malo.test/" }) }).then((r) => r.status)); check("el enlace no puede llevar a otra web", away === 403, String(away));
  const foreign = await post("/api/eventos", { events: [] }, { origin: "https://malo.test", "user-agent": "Mozilla/5.0 Firefox/140.0" }); check("otra web no puede enviar medidas", foreign.status === 403, String(foreign.status));
  for (const route of ["/api/admin/exportar?que=cuentas", "/es/admin", "/es/admin/cuentas", "/es/admin/estado"]) { const answer = await fetch(base + route, { redirect: "manual" }); check(`sin sesión no se ve ${route}`, answer.status === 307 && (answer.headers.get("location") ?? "").includes("/es/entrar"), `${answer.status} ${answer.headers.get("location")}`); }
  const own = await page.evaluate(() => fetch("/api/admin/exportar?que=cuentas").then((r) => ({ to: r.url, text: r.headers.get("content-type") }))); check("sin los dos pasos tampoco se exporta", !own.text.includes("csv"), JSON.stringify(own));
  const head = (await fetch(`${base}/es`)).headers, csp = head.get("content-security-policy") ?? "";
  check("cabeceras de seguridad", csp.includes("default-src 'self'") && !csp.includes("unsafe-eval") && csp.includes("frame-ancestors 'none'") && head.get("x-frame-options") === "DENY" && head.get("x-content-type-options") === "nosniff" && !head.get("x-powered-by"), csp);
  check("sin instalador no se anuncia ninguna versión", (await (await fetch(`${base}/api/version`)).json()).version === "");
  check("sin instalador no hay descarga", (await fetch(`${base}/api/descarga`)).status === 404 && (await fetch(`${base}/api/descarga?t=x.y`)).status === 404);
  // Con el cupo del día gastado por otros, el Admin sigue recibiendo su enlace.
  await database.query("insert into \"user\" (id, name, email) values ('u1', '', 'ana@browscreen.test')");
  const ask = async (email) => { const from = mails.length; await post("/api/auth/sign-in/magic-link", { email, callbackURL: "/es/cuenta" }, { "x-forwarded-for": "203.0.113.9" }); await wait(900); return mails.length - from; };
  check("quien ya tiene cuenta recibe su enlace", await ask("ana@browscreen.test") === 1);
  await database.query("insert into verification (id, identifier, value, expires_at) select 'lleno' || n, 'envio:' || n, '', now() + interval '1 hour' from generate_series(1, 90) n");
  check("gastado el tope del día, no sale ni uno más", await ask("ana@browscreen.test") === 0);
  check("y el Admin sigue pudiendo entrar", await ask("propietario@browscreen.test") === 1);
}

let server, browser, log = "";
try {
  // Errores de configuración que tienen que parar el despliegue.
  for (const [name, extra, text] of [
    ["para si faltan variables", { MAIL_FROM: "" }, "faltan MAIL_FROM"], ["para con una dirección local", { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }, "NEXT_PUBLIC_SITE_URL"],
    ["para sin condiciones revisadas", { SITE_PUBLISHED: "true" }, "falta TERMS_APPROVED"],
    ["para si migra por el grupo", { DATABASE_URL: "postgresql://a:b@ep-x-pooler.eu-central-1.aws.neon.tech/db" }, "sin -pooler"], ["para con el puerto 25", { SMTP_URL: "smtp://a:b@correo.test:25" }, "puerto 25"],
  ]) { const { code, out } = await reviewed(extra); check(name, code === 1 && out.includes(text), out); }
  { const { code, out } = await reviewed({ SITE_PUBLISHED: "true", TERMS_APPROVED: "true" }); check("sin titular avisa y no para", code === 0 && out.includes("AVISO  El aviso legal"), out); }
  let result;
  result = await reviewed({ DATABASE_URL: "postgresql://postgres:clavemuysecreta@127.0.0.1:1/x" }, "--conectar"); check("no enseña claves al fallar", result.code === 1 && !/clavemuysecreta|clavesecreta/.test(result.out), result.out);
  result = await reviewed({}, "--desplegar"); check("comprueba, conecta y migra", result.code === 0 && result.out.includes("está al día"), result.out);
  result = await reviewed({}, "--desplegar"); check("repetirlo no cambia nada", result.code === 0, result.out);

  const live = { NEXT_PUBLIC_SITE_URL: base };
  result = await run(["node_modules/next/dist/bin/next", "build"], live); check("compila", result.code === 0, result.out.slice(-2500));
  if (result.code !== 0) throw new Error("No se pudo compilar");
  // Con VERCEL=1 se usa también el cierre de conexiones de su paquete.
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(port)], { cwd: web, env: { ...env, ...live, VERCEL: "1" } });
  for (const pipe of [server.stdout, server.stderr]) pipe.on("data", (c) => (log += c));
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`${base}/es/legal`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  check("sin publicar no se indexa", (await (await fetch(`${base}/robots.txt`)).text()).includes("Disallow: /\n") || !(await (await fetch(`${base}/robots.txt`)).text()).includes("Allow"));

  result = await run(["scripts/vigilar.mjs"], live);
  check("responden la web, el correo y las licencias", result.code === 0 && result.out.match(/^OK /gm)?.length === 3, result.out);
  result = await run(["scripts/vigilar.mjs"], { ...live, NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:1", SMTP_URL: "smtp://127.0.0.1:1" });
  check("las caídas provocan alertas sin secretos", result.code === 1 && result.out.match(/^ALERTA /gm)?.length === 3 && !result.out.includes("clavesecreta"), result.out);
  browser = await chromium.launch({ executablePath: path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe") });
  const page = await (await browser.newContext({ locale: "es-ES" })).newPage();
  await page.goto(`${base}/es/entrar?volver=/es/cuenta`, { waitUntil: "networkidle" });
  await page.fill("#email", "propietario@browscreen.test"); await page.getByRole("button", { name: "Enviar el enlace" }).click(); await page.getByText("Mira tu correo").waitFor();
  for (let i = 0; i < 40 && !mails.length; i++) await new Promise((r) => setTimeout(r, 100));
  check("llega un correo", mails.length === 1, String(mails.length));
  const body = mails[0].replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))), link = body.match(/http:\/\/localhost:\d+\/es\/entrar\/confirmar\?[^\s"<]+/)?.[0];
  await page.goto(link); await page.getByRole("link", { name: "Entrar", exact: true }).click(); await page.waitForURL("**/es/cuenta");
  check("la sesión se guarda en PostgreSQL", (await database.query('select count(*)::int n from "session"')).rows[0].n === 1);
  // Una conexión cortada por el servidor no puede tirar la web.
  await new Promise((r) => setTimeout(r, 6_000)); check("vuelve a conectar tras el reposo", (await page.reload()).ok());
  await page.goto(`${base}/es/admin`); check("Admin pide antes los dos pasos", page.url().includes("/es/cuenta?aviso=protege") && await page.getByText("Para abrir Admin, activa antes").isVisible(), page.url());
  await safety(page);
  await database.query('update "user" set two_factor_enabled = true');
  await page.goto(`${base}/es/admin`); check("abre el panel del propietario", await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 10_000 }).then(() => true, () => false) && !page.url().includes("entrar"));
  // Las versiones anteriores de la aplicación abren esta dirección.
  for (const [route, to] of [["/es/cuenta/facturacion", "/es/cuenta"], ["/en/cuenta/facturacion", "/en/account"]]) { const answer = await page.goto(base + route); check(`${route} lleva a la cuenta`, answer.ok() && new URL(page.url()).pathname === to, page.url()); }
  await browser.close();
  if (process.env.WEB_PRENSA === "1") {
    const press = await run(["pruebas/prensa.mjs", base], { NODE_OPTIONS: "" });
    check("capturas públicas en dos idiomas", press.code === 0, press.out);
  }
  if (process.env.WEB_COMPLETA === "1") {
    for (const test of ["ayuda", "movil", "portada", "web"]) {
      console.log("Comprobando", test);
      const result = await run(["pruebas/" + test + ".mjs", base], { NODE_OPTIONS: "" });
      check(test, result.code === 0, result.out.split("\n").filter(line => /FALLO|Error|Timeout/.test(line)).join("\n"));
    }
  }
  check("el servidor no registra errores", !/error/i.test(log.replaceAll(/^(Enlace de acceso sin enviar: Tope diario de correos|.*Invalid callbackURL: https:\/\/malo\.test\/)$/gm, "")), log.slice(-2000));
} catch (error) { check("recorrido completo", false, `${error.message}\n${log.slice(-2500)}`); }
finally { await browser?.close(); if (server?.exitCode === null) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"]); smtp.close(); await pg.stop(); await database.close(); }
console.log(failed ? `${failed} fallos` : "Todo en PASS");
process.exit(failed ? 1 : 0);
