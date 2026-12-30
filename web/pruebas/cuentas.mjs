/* Prueba cuentas, medición, panel privado, descarga y equipos conectados. Arranca su propio servidor, con una base de datos temporal.
   Sin nada lo prueba todo. Con «cuentas», «licencias», «pasos» o «correo», solo esa parte: se pueden lanzar a la vez. */
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHash, createHmac } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { accessibility } from "./axe.mjs";

const web = path.resolve(import.meta.dirname, ".."), part = process.argv[2] ?? "", port = { admin: 3116, licencias: 3101, pasos: 3103, correo: 3104 }[part] ?? 3100, base = `http://localhost:${port}`;
const tools = path.join(web, "../tests/browser-test"), out = path.join(import.meta.dirname, "salida");
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const shell = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
const data = mkdtempSync(path.join(tmpdir(), "browscreen-pruebas-"));
mkdirSync(out, { recursive: true });
// También al arrancar el navegador: lo que se envía al cerrar una página no usa el del contexto, y el de verdad se descarta como robot.
const AGENT = "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36";
const owner = "propietario@browscreen.test";
const clean = Object.fromEntries(["DATABASE_URL", "ADMIN_EMAIL", "SMTP_URL", "SITE_PUBLISHED", "LICENSE_PRIVATE_KEY"].map((key) => [key, ""]));

let failed = 0, log = "", server;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FALLO"} ${name} ${ok ? "" : extra}`); };
async function start(env = {}) {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "localhost", "-p", String(port)], { cwd: web, env: { ...process.env, ...clean, NODE_ENV: "development", NEXT_DIST_DIR: `.next-pruebas/${part || "todo"}`, BROWSCREEN_DATA_DIR: data, RELEASE_URL: part === "licencias" ? "" : "https://descargas.test/Browscreen.exe", ...env } });
  for (const pipe of [server.stdout, server.stderr]) pipe.on("data", (chunk) => (log += chunk));
  for (let i = 0; i < 120; i++) { if (server.exitCode !== null) throw new Error(`El servidor se cierra al arrancar, código ${server.exitCode}\n${log.slice(-1500)}`); try { if ((await fetch(`${base}/es/legal`)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  throw new Error("El servidor no responde");
}
const stop = async () => { if (server.exitCode !== null) return; const gone = new Promise((r) => server.once("exit", r)); spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"]); await gone; };

const errors = [];
// La prueba reinicia el servidor con páginas abiertas: que la recarga de desarrollo pierda la conexión no es un fallo.
const known = /status of 4|_next\/hmr.*ERR_CONNECTION_REFUSED/;
let browser;
const context = async (options = {}) => { const c = await browser.newContext({ locale: "es-ES", viewport: { width: 1440, height: 900 }, userAgent: AGENT, ...options }); c.setDefaultNavigationTimeout(90_000); if (part === "licencias") c.setDefaultTimeout(60_000); c.on("page", (page) => { const go = page.goto.bind(page); page.goto = async (...to) => { const response = await go(...to); await awake(page); return response; }; page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`)); page.on("console", (m) => m.type() === "error" && !known.test(m.text()) && errors.push(`${page.url()} ${m.text()}`)); }); return c; };
/** Con el procesador limitado, un clic antes de que React arranque se pierde. */
const awake = (page) => page.waitForFunction(() => { const node = document.querySelector("main form"); return !node || Object.keys(node).some((key) => key.startsWith("__react")); });
async function signIn(c, email, back = "/es/cuenta") {
  const page = await c.newPage();
  await page.goto(`${base}/es/entrar?volver=${encodeURIComponent(back)}`, { waitUntil: "networkidle" });
  await page.fill("#email", email); await page.getByRole("button", { name: "Enviar el enlace" }).click();
  const link = await page.getByRole("link", { name: "Abrir el enlace" }).getAttribute("href", { timeout: 20_000 });
  await page.goto(link); await page.getByRole("link", { name: "Entrar", exact: true }).click(); await page.waitForURL(`${base}${back}`); await awake(page);
  return { page, link };
}
const over = (page) => page.evaluate(() => { document.body.style.overflowX = "visible"; return document.documentElement.scrollWidth - innerWidth; });
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.jpg`), type: "jpeg", quality: 85, fullPage: true, caret: "initial" });
const path_ = (name) => path.join(out, `${name}.jpg`);
const event = (page, body, headers = {}) => fetch(`${base}/api/eventos`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { origin: base, "user-agent": "Mozilla/5.0 Chrome", ...headers } }).then((r) => r.status);

const view = (data) => ({ events: [{ type: "view", ...data }] });

/** Las secciones del panel con datos reales, la ficha de una cuenta, la exportación y el permiso. */
async function panel(admin) {
  const read = async (url) => { await admin.goto(base + url, { waitUntil: "networkidle" }); return admin.locator("main").innerText(); };
  let text = await read("/es/admin/visitas");
  check("tiempo y final de la página, medidos en el navegador", /\/descargar\t1\t[^\n]*\t\d+ s\t100 %/.test(text), text.match(/\/descargar[^\n]*/)?.[0]);
  check("visitas: origen, campaña, país, dispositivo y tiempo", ["ejemplo.test", "reddit / lanzamiento", "México", "Móvil", "1 min 30 s"].every((word) => text.includes(word)) && !text.includes("secreto"), text.slice(0, 900));
  text = await read("/es/admin/uso"); check("uso: lo que se pulsa, también en la página de verdad", text.includes("Enviarse el enlace al PC") && text.includes("Botón Ensayar la instalación"), text.slice(0, 600));
  text = await read("/es/admin/estado"); check("estado: errores sin su mensaje, direcciones rotas y rapidez", text.includes("TypeError · /help") && text.includes("/inventada") && text.includes("Sale lo principal") && !text.includes("ana@"), text.slice(0, 900));
  text = await read("/es/admin/buscadores"); check("buscadores: ninguna página por mejorar", text.includes("Títulos y descripciones bien"), text.slice(0, 1500));
  await read("/es/admin/cuentas"); await admin.locator("#cuentas").getByRole("link", { name: "ana@browscreen.test" }).click(); await admin.waitForURL("**/cuentas/*"); text = await admin.locator("main").innerText();
  check("la ficha reúne rol, sesiones y equipos", ["Usuario", "Sesiones en la web", "Sus PC"].every((word) => text.includes(word)) && !/PRO|€/.test(text), text.slice(0, 700)); await shot(admin, "admin-ficha");
  const get = (what) => admin.evaluate((url) => fetch(url).then(async (r) => ({ status: r.status, type: r.headers.get("content-type"), text: await r.text() })), `/api/admin/exportar?que=${what}`);
  const days = await get("dias"), people = await get("cuentas"); check("exporta en CSV", days.type.includes("text/csv") && days.text.split("\r\n").length === 31 && people.text.includes("ana@browscreen.test") && (await get("otra")).status === 404);
  text = await read("/es/admin/estado"); check("la exportación queda en el registro", text.includes("Exportaste datos"));
  await admin.getByRole("button", { name: "No contar las mías" }).click(); check("el Admin puede no contarse", await admin.getByRole("button", { name: "Volver a contarlas" }).isVisible() && await admin.evaluate(() => localStorage.getItem("browscreen-no-contar") === "1"));
  await admin.getByRole("button", { name: "Volver a contarlas" }).click(); await admin.goto(`${base}/es/admin`);
}

/** Borrar está plegado, como en la aplicación. */
const erase = async (page, email) => { if (!(await page.locator("#borrar").evaluate((node) => node.open))) await page.locator("#borrar summary").click(); await page.fill("#confirm", email); await page.getByRole("button", { name: "Borrar para siempre" }).click(); };

let ownerPage;
/* Clics por guía, descarga abierta y ancho de las páginas del panel. */
async function pages(mio) {
  ownerPage = await mio.newPage();
  check("clics de dos guías", await event(0, { events: ["guia-tv", "guia-tablet"].map(name => ({ type: "action", name })) }) === 204);
  await ownerPage.goto(base + "/es/admin/uso");
  await ownerPage.getByText("/tablet-como-segundo-monitor").first().waitFor({ timeout: 8000 }).catch(() => {});
  const clicks = await ownerPage.locator("main").innerText();
  check("Admin separa los clics por guía", clicks.includes("/tele-como-segundo-monitor") && clicks.includes("/tablet-como-segundo-monitor"));
  // Entre que sube la versión y se compila su instalador, la web no ofrece la descarga.
  const version = readFileSync(path.join(web, "src/config/site.ts"), "utf8").match(/version: "([\d.]+)"/)[1], built = part !== "licencias" || existsSync(path.join(web, `../Browscreen-${version}-win-x64-Setup.exe`));
  await ownerPage.goto(base + "/es/descargar"); check(built ? "descarga para todos, sin invitación" : "sin instalador, no se ofrece la descarga", await ownerPage.locator("main a[download]").count() === (built ? 1 : 0));
  if (!built) console.log(`PENDIENTE descarga completa: falta compilar el instalador ${version}`);
  if (part === "licencias" && built) { const file = Buffer.from(await (await fetch(`${base}/api/descarga`)).arrayBuffer()); check("entrega el instalador completo", createHash("sha256").update(file).digest("hex").toUpperCase() === readFileSync(path.join(web, "../SHA256.txt"), "utf8").trim()); }
  check("la lista de espera ya no existe", (await Promise.all(["/api/lista", "/es/lista/confirmar", "/es/lista/invitacion"].map((url) => fetch(base + url)))).every((answer) => answer.status === 404) && !(await ownerPage.locator("main").innerText()).includes("beta"));
  for (const width of [1440, 390, 320]) for (const url of ["/es/descargar", "/en/descargar", "/es/activar", "/es/admin", "/es/admin/informes"]) { await ownerPage.setViewportSize({ width, height: 844 }); await ownerPage.goto(base + url, { waitUntil: "networkidle" }); const extra = await over(ownerPage); check(`sin desplazamiento horizontal ${width} ${url}`, extra <= 0, `${extra} px`); if (width === 1440) { const found = await accessibility(ownerPage); check(`accesibilidad ${url}`, !found.length, `\n${found.join("\n")}`); } if (url === "/es/descargar") await shot(ownerPage, `lista-${width}`); }
  await ownerPage.setViewportSize({ width: 1440, height: 900 });
}

/* Licencias con el módulo real de la aplicación. Solo se sustituye el cifrado de Windows. */
async function licenses() {
  const app = path.resolve(process.env.APP_SOURCE || path.join(web, "../windows"), "app/license.js"), { create } = createRequire(app)(app);
  const publicKey = spawnSync(process.execPath, ["scripts/clave-licencias.mjs"], { cwd: web, encoding: "utf8", env: { ...process.env, LICENSE_PRIVATE_KEY: "", BROWSCREEN_DATA_DIR: data } }).stdout;
  const vault = { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async (text) => Buffer.from(text), decryptStringAsync: async (bytes) => ({ result: bytes.toString(), shouldReEncrypt: false }) };
  const at = {}, pc = (name) => create({ config: { url: base, publicKey }, file: path.join(data, name), vault, name, address: () => at[name] ?? "" });
  const c = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.7" } }), first = pc("PC-1"), url = await first.begin(), anon = await c.newPage(); await anon.goto(url); check("activar pide entrar", anon.url().includes("/es/entrar?volver="));
  await first.check(); check("pedir el código no da nada", !first.can("link"));
  const { page } = await signIn(c, "lia@browscreen.test", new URL(url).pathname + new URL(url).search);
  check("tras entrar vuelve al código", await page.getByRole("button", { name: "Conectar este PC" }).isVisible());
  const press = async () => { await page.getByRole("button", { name: "Conectar este PC" }).click(); await page.waitForURL("**aviso=*"); };
  // Cualquier cuenta sirve, y se gestiona también desde la aplicación.
  const free = pc("CUALQUIERA"), ticket = new URL(await free.begin()), { page: mate } = await signIn(await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.78" } }), "gratis@browscreen.test", ticket.pathname + ticket.search);
  const join = async () => { await mate.getByRole("button", { name: "Conectar este PC" }).click(); await mate.waitForURL("**aviso=*"); }; await join(); await free.check(); await free.account();
  let mine = free.info().account; check("una cuenta cualquiera recibe el enlace", free.info().signed && free.can("link") && mine.email === "gratis@browscreen.test" && mine.devices.length === 1 && mine.devices[0].own, JSON.stringify(free.info()));
  await free.account({ name: " Lía  " }); await mate.goto(`${base}/es/cuenta`); check("cambiar el nombre en la aplicación llega a la web", free.info().account.name === "Lía" && await mate.inputValue("#name") === "Lía");
  const spy = pc("ESPIA"), away = { headers: { "Content-Type": "application/json" }, method: "POST" }, ask = async (body) => { const r = await fetch(`${base}/api/licencias/cuenta`, { ...away, body: JSON.stringify(body) }); return r.ok ? r.json() : r.status; };
  check("la cuenta no se abre sin su secreto", (await ask({ secret: "a".repeat(43) })).status === "removed" && await ask({ secret: "x" }) === 400 && await ask({ secret: "a".repeat(43), name: "x".repeat(81) }) === 400);
  // Otra persona no puede quitar un PC que no es suyo.
  const others = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.77" } }), go2 = new URL(await spy.begin()), { page: theirs } = await signIn(others, "otra@browscreen.test", go2.pathname + go2.search); await theirs.getByRole("button", { name: "Conectar este PC" }).click(); await theirs.waitForURL("**aviso=done"); await spy.check();
  await spy.account({ remove: mine.devices[0].id }); await free.account(); check("nadie quita un PC de otra cuenta", free.info().signed && free.info().account.devices.length === 1 && spy.info().account.email === "otra@browscreen.test");
  const twin = pc("GEMELO"); await mate.goto(await twin.begin()); await join(); await twin.check(); await free.account(); const victim = free.info().account.devices.find((item) => item.name === "GEMELO"); await free.account({ remove: victim.id }); await twin.check();
  check("quitar otro PC desde la aplicación", free.info().account.devices.length === 1 && !twin.info().signed && !twin.can("link") && twin.info().end === "removed");
  await free.remove(); check("cerrar sesión en la aplicación", !free.info().signed && !free.info().account && !free.can("link"));
  await page.goto(url); await shot(page, "activar"); check("se ve el código y el PC", await page.getByText(new URL(url).searchParams.get("codigo")).isVisible() && await page.getByText("PC-1", { exact: true }).isVisible());
  await press(); check("activar desde la web", await page.getByRole("heading", { name: "PC conectado" }).isVisible()); await first.check();
  // Las versiones anteriores a la 0.4.37 aún piden las cinco funciones y el plan.
  const { secret: older } = JSON.parse(readFileSync(path.join(data, "PC-1"), "utf8")), given = await (await fetch(`${base}/api/licencias/estado`, { method: "POST", body: JSON.stringify({ secret: older }) })).json(), token = JSON.parse(Buffer.from(given.license.split(".")[0], "base64url"));
  check("también quedan libres las versiones anteriores", first.can("link") && token.plan === "once" && token.expires === null && ["port", "image", "scenes", "link", "deck"].every((right) => token.rights.includes(right)) && (await ask({ secret: older })).pro === true, JSON.stringify(token));
  const again = pc("PC-1"); await again.load(); check("y las conserva al reiniciar", again.can("link"));
  await page.goto(url); check("el código no se reutiliza", await page.getByText("no existe o ha caducado").isVisible());
  const more = [pc("PC-2"), pc("PC-3"), pc("PC-4")]; for (const item of more) { await page.goto(await item.begin()); await press(); await item.check(); }
  check("tres equipos y ni uno más", more[1].can("link") && !more[2].can("link") && await page.getByText("Ya tienes 3 PC conectados").isVisible()); await shot(page, "activar-lleno");
  await page.getByRole("button", { name: "Quitar: PC-1" }).click(); await page.waitForURL((now) => !now.search.includes("aviso")); await press(); await more[2].check(); await first.check();
  check("quitar uno deja sitio y lo apaga", more[2].can("link") && !first.can("link") && first.info().end === "removed");
  await more[0].remove(); await page.goto(`${base}/es/cuenta`); check("quitarlo desde la aplicación", await page.locator("#equipos li").count() === 2 && !more[0].can("link")); await shot(page, "equipos");
  await page.goto(`${base}/es/activar`); check("los equipos se ven también al activar", await page.getByRole("button", { name: /^Quitar: / }).count() === 2);
  // Enlace personalizado.
  const go = async (name) => { const r = await fetch(`${base}/${name}`, { redirect: "manual", headers: { "accept-language": "es" } }), to = r.headers.get("location") ?? ""; return `${r.status} ${to.startsWith("http") && new URL(to).origin === base ? new URL(to).pathname : to}`; }, refused = (work) => work.then(() => false, (error) => /disponible/.test(error.message));
  const [, sala, otro] = more; at["PC-3"] = "192.168.1.20:7123"; at["PC-4"] = "10.0.0.8:7500"; check("un nombre libre lleva a la página de siempre", await go("sala") === "307 /es/sala");
  await sala.setLink("Sala"); check("el enlace lleva a la dirección del PC, también en mayúsculas", await go("sala") === "307 http://192.168.1.20:7123/" && await go("SALA") === "307 http://192.168.1.20:7123/", await go("sala"));
  check("ni nombres ocupados ni páginas de la web", await refused(otro.setLink("sala")) && await refused(otro.setLink("help")) && await refused(otro.setLink("mi-browscreen")));
  at["PC-3"] = "192.168.1.31:7123"; sala.tick(); for (let i = 0; i < 50 && !(await go("sala")).includes(".31:"); i++) await new Promise((r) => setTimeout(r, 100)); check("sigue al PC si cambia su dirección", await go("sala") === "307 http://192.168.1.31:7123/");
  const { secret } = JSON.parse(readFileSync(path.join(data, "PC-3"), "utf8")), send = (address) => fetch(`${base}/api/licencias/enlace`, { method: "POST", body: JSON.stringify({ secret, address }) }).then((r) => r.json()).then((x) => x.status);
  const bad = await Promise.all(["8.8.8.8:7123", "malo.test:7123", "192.168.1.5:80", "192.168.1.5:7123/x", "192.168.1.999:7123", "172.32.0.1:7123", "127.0.0.1:7123", "192.168.1.5:7123@malo.test"].map(send)); check("solo admite direcciones de la red local", bad.every((x) => x === "network") && await go("sala") === "307 http://192.168.1.31:7123/", bad.join());
  await sala.setLink("salon"); check("cambiar de nombre libera el anterior", await go("sala") === "307 /es/sala" && (await go("salon")).includes("192.168.1.31"));
  const race = await Promise.allSettled([sala.setLink("carrera"), otro.setLink("carrera")]); check("dos a la vez no comparten nombre", race.filter((x) => x.status === "fulfilled").length === 1);
  await sala.setLink("salon"); await otro.setLink("tele"); await page.goto(`${base}/es/cuenta`); check("la cuenta enseña el enlace de cada PC", await page.getByText("/salon").isVisible() && await page.getByText("/tele").isVisible()); await shot(page, "equipos-enlace");
  const saved = JSON.stringify(await page.evaluate(() => fetch("/api/cuenta/datos").then((r) => r.json()))); check("el enlace sale en la copia de datos", saved.includes('"salon"') && saved.includes("192.168.1.31:7123"));
  await otro.setLink(""); check("quitar el enlace lo borra", (await go("tele")) === "307 /es/tele"); await otro.setLink("tele");
  // Dos activaciones a la vez con una sola plaza.
  const pair = [pc("PC-5"), pc("PC-6")], codes = await Promise.all(pair.map((item) => item.begin())), tabs = await Promise.all(codes.map(async (href) => { const tab = await c.newPage(); await tab.goto(href, { waitUntil: "networkidle" }); return tab; }));
  await Promise.all(tabs.map(async (tab) => { await tab.getByRole("button", { name: "Conectar este PC" }).click(); await tab.waitForURL(url => url.searchParams.has("aviso"), { waitUntil: "commit" }); })); await Promise.all(pair.map((item) => item.check()));
  check("dos a la vez no pasan del límite", pair.filter((item) => item.can("link")).length === 1);
  const post = (route, body) => fetch(`${base}/api/licencias/${route}`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.status);
  check("rechaza peticiones mal formadas", await post("solicitud", {}) === 400 && await post("estado", { secret: "x" }) === 400 && await post("baja", null) === 400);
  check("un secreto inventado no obtiene nada", (await (await fetch(`${base}/api/licencias/estado`, { method: "POST", body: JSON.stringify({ secret: "a".repeat(43) }) })).json()).status === "removed");
  const copy = JSON.stringify(await page.evaluate(() => fetch("/api/cuenta/datos").then((r) => r.json()))); check("los equipos salen en la copia, sin secretos", copy.includes("PC-4") && !/secret|hash/i.test(copy));
}

/* Un problema enviado con el código de la aplicación llega al panel de Admin. */
async function reports(admin) {
  const app = path.resolve(process.env.APP_SOURCE || path.join(web, "../windows"), "app/license.js"), { report } = createRequire(app)(app).create({ config: { url: base }, file: path.join(data, "sin-cuenta"), name: "PC", vault: {} });
  const page = await admin.newPage(), one = { id: crypto.randomUUID(), text: "Se corta el sonido <b>siempre</b>\nal cambiar de escena", mail: "Rita@Browscreen.test", details: "Browscreen 0.0.1 · Windows 10", version: "0.0.1", lang: "es" };
  await report(one); await report(one); await report({ ...one, id: crypto.randomUUID(), text: "Sin correo", mail: "", lang: "en" });
  const box = page.locator("#informes"), item = box.locator("li").filter({ hasText: "Se corta el sonido" });
  await page.goto(`${base}/es/admin/informes`); check("el informe llega al panel, una sola vez y como texto", await box.locator("li").count() === 2 && await item.count() === 1 && await item.getByText("<b>siempre</b>").isVisible() && await box.getByText("Abiertos 2").isVisible());
  check("con el correo y los datos técnicos", (await item.getByRole("link").getAttribute("href")).startsWith("mailto:rita%40browscreen.test") && !await item.locator("pre").isVisible()); await item.locator("summary").click(); check("los datos se despliegan", (await item.locator("pre").textContent()) === one.details); await shot(page, "informes");
  const found = await accessibility(page); check("accesibilidad de los informes", !found.length, `\n${found.join("\n")}`); await page.setViewportSize({ width: 320, height: 844 }); await page.goto(`${base}/es/admin/informes`, { waitUntil: "networkidle" }); const extra = await over(page); check("los informes caben a 320", extra <= 0, `${extra} px`); await shot(page, "informes-movil"); await page.setViewportSize({ width: 1440, height: 900 });
  await item.getByRole("button", { name: "Resuelto" }).click(); await box.getByText("Resueltos 1").waitFor(); check("resolver lo quita de los abiertos", await item.count() === 0 && await box.getByRole("button", { name: "Borrar" }).count() === 0);
  await box.getByRole("link", { name: /Resueltos/ }).click(); await item.getByRole("button", { name: "Reabrir" }).click(); await box.getByText("Abiertos 2").waitFor(); await box.getByRole("link", { name: /Abiertos/ }).click(); await item.getByRole("button", { name: "Resuelto" }).click(); await box.getByText("Resueltos 1").waitFor();
  await box.getByRole("link", { name: /Resueltos/ }).click(); await item.getByRole("button", { name: "Borrar" }).click(); await box.getByText("Resueltos 0").waitFor(); check("borrar uno resuelto", await box.locator("li").count() === 0);
  const post = (body, headers = {}) => fetch(`${base}/api/informes`, { method: "POST", headers, body: JSON.stringify(body) }).then((r) => r.status), good = { ...one, id: crypto.randomUUID() };
  const bad = await Promise.all([{}, { ...good, id: "x" }, { ...good, text: " " }, { ...good, text: "x".repeat(4001) }, { ...good, mail: "a b" }, { ...good, version: "<b>" }, { ...good, details: "x".repeat(16001) }].map((body) => post(body))); check("rechaza informes mal formados", bad.every((x) => x === 400), bad.join());
  check("y los enviados desde otra página", await post(good, { origin: "https://ajena.test" }) === 403);
  // Quien borra su cuenta borra también lo que envió con su correo.
  const c = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.90" } }), { page: rita } = await signIn(c, "rita@browscreen.test"); await report(good);
  check("el informe sale en la copia de datos", (await rita.evaluate(() => fetch("/api/cuenta/datos").then((r) => r.json()))).reports.length === 1);
  check("sin ser Admin no se ve el panel", (await rita.goto(`${base}/es/admin/informes`)).status() === 404 || await rita.locator("#informes").count() === 0);
  await rita.goto(`${base}/es/cuenta`); await erase(rita, "rita@browscreen.test"); await rita.waitForURL("**aviso=borrada"); await page.goto(`${base}/es/admin/informes`); check("borrar la cuenta borra sus informes", await box.getByText("Abiertos 1").isVisible());
  let last = 0; for (let i = 0; i < 40 && last !== 429; i++) last = await post({}); check("hay un tope por minuto", last === 429); await page.close();
}

/* Usuario y Admin. */
async function roles(admin, ana) {
  const role = async (page) => { await page.goto(`${base}/es/cuenta`); return page.locator("main section h2 + span").first().innerText(); };
  const c = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.9" } }), { page: rita } = await signIn(c, "rita@browscreen.test");
  check("los dos roles", await role(rita) === "Usuario" && await role(ana) === "Usuario" && await role(admin) === "Admin");
  const status = await rita.evaluate(() => fetch("/api/auth/update-user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role: "admin" }) }).then((r) => r.status));
  check("nadie se hace Admin desde la API", await role(rita) === "Usuario", String(status));
  await admin.goto(`${base}/es/admin/cuentas`); check("el panel no reparte el rol Admin", await admin.locator("#cuentas").getByRole("button", { name: /Admin/ }).count() === 0 && await admin.locator("#cuentas li").getByRole("button").count() === 0);
  await rita.goto(`${base}/es/cuenta`); await erase(rita, "rita@browscreen.test"); await rita.waitForURL("**/entrar?aviso=borrada"); await c.close();
}

/** Lo que haría Google Authenticator con la clave. */
function appCode(key, now = Date.now()) {
  const bits = [...key.replace(/=+$/, "")].map((letter) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(letter).toString(2).padStart(5, "0")).join("");
  const secret = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2))), step = Buffer.alloc(8); step.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const hash = createHmac("sha1", secret).update(step).digest(); return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/* Verificación en dos pasos: activar, entrar, códigos de respaldo, bloqueo y desactivar. */
async function twoSteps() {
  const email = "dora@browscreen.test", from = (n) => ({ extraHTTPHeaders: { "x-forwarded-for": `192.0.2.${n}` } });
  const c = await context(from(20)), old = await context(from(21)), { page } = await signIn(c, email), { page: other } = await signIn(old, email), box = page.locator("#seguridad");
  const enter = async (tab, code, button) => { await tab.locator("#step-code").fill(code); await tab.getByRole("button", { name: button, exact: true }).click(); };
  await shot(page, "pasos-apagado"); await box.getByRole("button", { name: "Activar" }).click();
  const key = await box.locator("[data-key]").innerText(), wrong = (appCode(key) === "000000" ? "000001" : "000000");
  check("enseña el QR y la clave", await box.getByRole("img", { name: /QR/ }).locator("svg").count() === 1 && /^[A-Z2-7]{32,}$/.test(key), key.length); await page.waitForTimeout(300); await shot(page, "pasos-qr");
  await enter(page, wrong, "Confirmar"); await box.getByText("El código no es correcto").waitFor(); await other.goto(`${base}/es/cuenta`); check("un código malo no la activa", await other.getByText("Desactivada").isVisible());
  await enter(page, appCode(key), "Confirmar"); await box.locator("[data-codes] li").first().waitFor(); const spares = await box.locator("[data-codes] li").allInnerTexts(); await page.waitForTimeout(300); await shot(page, "pasos-codigos");
  check("activa y da diez códigos de respaldo", spares.length === 10 && await box.getByText("Activada").isVisible());
  await other.goto(`${base}/es/cuenta`); check("activar cierra las demás sesiones", other.url().includes("/entrar"));
  await page.goto(`${base}/es/cuenta`); check("quien la activa sigue dentro", await box.getByText("Activada").isVisible());

  // Hasta dar el código no hay sesión, ni siquiera con la cookie que se crea por el camino.
  const verify = async (n) => {
    const tab = await (await context(from(n))).newPage(); await tab.goto(`${base}/es/entrar?volver=/es/cuenta`, { waitUntil: "networkidle" }); await tab.fill("#email", email); await tab.getByRole("button", { name: "Enviar el enlace" }).click();
    const link = await tab.getByRole("link", { name: "Abrir el enlace" }).getAttribute("href"); await tab.goto(link); return base + await tab.getByRole("link", { name: "Entrar", exact: true }).getAttribute("href");
  };
  const answer = await fetch(await verify(22), { redirect: "manual" }), cookies = answer.headers.getSetCookie(), tokens = cookies.filter((item) => /session_token=[^;]/.test(item));
  check("el enlace lleva al código", answer.status === 302 && answer.headers.get("location").includes("/es/entrar/codigo?volver="), `${answer.status} ${answer.headers.get("location")}`);
  const access = await Promise.all([...tokens.map((item) => item.split(";")[0]), cookies.map((item) => item.split(";")[0]).join("; ")].map((cookie) => fetch(`${base}/api/cuenta/datos`, { headers: { cookie } }).then((r) => r.status)));
  check("sin el código no hay sesión", access.every((status) => status === 401), access.join());

  // El correo admite cinco enlaces cada cuarto de hora, así que cada uno se aprovecha.
  const half = async (n) => { const tab = await (await context(from(n))).newPage(); await tab.goto(await verify(n)); await tab.waitForURL("**/entrar/codigo?*"); await awake(tab); return tab; };
  const send = async (tab, code) => { await tab.fill("#code", code); await tab.getByRole("button", { name: "Entrar", exact: true }).click(); };
  const third = await context(from(23)); await third.addCookies(cookies.map((item) => item.split(";")[0].split("=")).filter(([, value]) => value).map(([name, ...value]) => ({ name, value: value.join("="), url: base })).filter((item) => !item.name.includes("session_token")));
  const tab = await third.newPage(); await tab.goto(answer.headers.get("location")); await tab.waitForTimeout(800); await shot(tab, "pasos-entrar"); await tab.context().newPage().then(async (extra) => { await extra.goto(`${base}/es/cuenta`); check("a medias, la cuenta sigue cerrada", extra.url().includes("/entrar")); await extra.close(); });
  await send(tab, wrong); await tab.getByText("El código no es correcto").waitFor(); check("un código malo no entra", tab.url().includes("/entrar/codigo"));
  await tab.getByRole("button", { name: "Usar un código de respaldo" }).click(); await send(tab, spares[0]); await tab.waitForURL(`${base}/es/cuenta`); check("un código de respaldo entra y vuelve a donde iba", true);
  const fourth = await half(24); await fourth.getByRole("button", { name: "Usar un código de respaldo" }).click(); await send(fourth, spares[0]); await fourth.getByText("El código no es correcto").waitFor(); check("un código de respaldo sirve una sola vez", true);
  await fourth.getByRole("button", { name: "Usar la aplicación" }).click(); await send(fourth, appCode(key)); await fourth.waitForURL(`${base}/es/cuenta`); check("con el código de la aplicación entra", true);

  const post = (route, body) => page.evaluate(([to, json]) => fetch(`/api/auth/two-factor/${to}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(json) }).then((r) => r.status), [route, body]);
  const closed = []; for (const route of ["disable", "get-totp-uri", "generate-backup-codes", "enable"]) closed.push(await post(route, {})); check("con la sesión no basta para quitarla ni ver la clave", closed.every((status) => status === 404), closed.join());
  check("con la sesión abierta no se prueban códigos", await post("verify-totp", { code: wrong }) === 403);
  const copy = JSON.stringify(await page.evaluate(() => fetch("/api/cuenta/datos").then((r) => r.json()))); check("la copia de datos no lleva la clave", !/secret|backup/i.test(copy) && copy.includes('"twoFactorEnabled":true'));
  for (const url of ["/es/cuenta"]) { await page.goto(base + url, { waitUntil: "networkidle" }); await box.getByRole("button", { name: "Desactivar" }).click(); const found = await accessibility(page); check("accesibilidad al pedir el código", !found.length, `\n${found.join("\n")}`); }
  await enter(page, wrong, "Desactivar"); await box.getByText("El código no es correcto").waitFor(); check("quitarla pide un código bueno", await box.getByText("Activada").isVisible());
  await box.getByRole("button", { name: "Cancelar" }).click(); await box.getByRole("button", { name: "Crear códigos nuevos" }).click(); await enter(page, spares[1], "Crear códigos nuevos"); await box.locator("[data-codes] li").first().waitFor();
  const fresh = await box.locator("[data-codes] li").allInnerTexts(); check("renovar cambia los códigos", fresh.length === 10 && !fresh.some((item) => spares.includes(item))); await box.getByRole("button", { name: "Ya los tengo" }).click();
  await box.getByRole("button", { name: "Desactivar" }).click(); await enter(page, appCode(key), "Desactivar"); await box.getByText("Desactivada").waitFor(); await signIn(await context(from(26)), email); check("al quitarla se entra solo con el enlace", true);
  // Bloqueo por cuenta, aunque los intentos lleguen a la vez.
  await box.getByRole("button", { name: "Activar" }).click(); const next = await box.locator("[data-key]").innerText(), bad = appCode(next) === "000000" ? "000001" : "000000"; await enter(page, appCode(next), "Confirmar"); await box.getByRole("button", { name: "Ya los tengo" }).click(); await box.getByRole("button", { name: "Desactivar" }).click();
  for (let i = 0; i < 10; i++) { await enter(page, bad, "Desactivar"); await page.waitForFunction(() => !document.querySelector("#seguridad button:disabled")); }
  await enter(page, appCode(next), "Desactivar"); await box.getByText("Demasiados intentos").waitFor(); check("diez fallos bloquean quince minutos, también con el código bueno", await box.getByText("Activada").isVisible());
}

/* Cambio de correo, botones de arriba y salir. */
async function mail() {
  const c = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.40" } }), { page } = await signIn(c, "eva@browscreen.test"), boss = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.41" } }), { page: admin } = await signIn(boss, owner), phone = await (await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.42" } })).newPage();
  const ask = async (to) => { await page.goto(`${base}/es/cuenta`, { waitUntil: "networkidle" }); await page.getByRole("button", { name: "Cambiar correo" }).click(); await page.fill("#new-email", to); await page.getByRole("button", { name: "Enviar el enlace" }).click(); };
  const open = async () => page.getByRole("link", { name: "Abrir el enlace" }).getAttribute("href"), mine = () => page.evaluate(() => fetch("/api/cuenta/datos").then((r) => r.json())).then((all) => all.profile.email);
  const visit = async (href, button) => { await phone.goto(href, { waitUntil: "networkidle" }); await phone.getByRole("button", { name: button }).click(); };
  await ask("eva@browscreen.test"); await page.getByText("Ese ya es tu correo").waitFor(); check("no acepta el mismo correo", true);
  await ask("eva.nueva@browscreen.test"); await page.getByText("te hemos enviado a eva@browscreen.test").waitFor(); await page.waitForTimeout(400); await shot(page, "correo-pedido"); const first = await open();
  await phone.goto(first); await shot(phone, "correo-permitir"); check("abrir el enlace no cambia nada", await mine() === "eva@browscreen.test");
  await visit(first, "Sí, cambiarlo"); await phone.getByRole("heading", { name: "Falta un paso" }).waitFor(); check("con permiso del antiguo aún falta el nuevo", await mine() === "eva@browscreen.test");
  const second = await phone.getByRole("link", { name: "Abrir el enlace" }).getAttribute("href"); await phone.goto(first); check("el enlace del antiguo sirve una vez", await phone.getByRole("heading", { name: "Este enlace no sirve" }).isVisible());
  await visit(second, "Usar este correo"); await phone.getByRole("heading", { name: "Correo cambiado" }).waitFor(); await page.goto(`${base}/es/cuenta`); check("al confirmar el nuevo se cambia y sigue dentro", await mine() === "eva.nueva@browscreen.test" && await page.getByText("eva.nueva@browscreen.test").isVisible());
  await ask(owner); await visit(await open(), "Sí, cambiarlo"); await visit(await phone.getByRole("link", { name: "Abrir el enlace" }).getAttribute("href"), "Usar este correo"); await phone.getByRole("heading", { name: "Ese correo ya tiene cuenta" }).waitFor(); check("no se queda con el correo de otra cuenta", await mine() === "eva.nueva@browscreen.test");
  await phone.goto(`${base}/es/cuenta/correo?t=${"a".repeat(43)}`); check("un enlace inventado no sirve", await phone.getByRole("heading", { name: "Este enlace no sirve" }).isVisible());

  // Botones de arriba.
  await admin.goto(`${base}/es/cuenta`, { waitUntil: "networkidle" }); await admin.waitForTimeout(300); await shot(admin, "cuenta-admin"); await admin.evaluate(() => { window.sigue = true; });
  const mark = () => admin.locator("[data-marca]").evaluate((node) => { const box = node.getBoundingClientRect(); return [box.left, box.width]; }), at = (name) => admin.locator("[data-tabs] a", { hasText: name }).boundingBox(), fits = async (name) => { const [left, width] = await mark(), box = await at(name); return Math.abs(left - box.x) < 1.5 && Math.abs(width - box.width) < 1.5; };
  check("la marca está en Cuenta", await fits("Cuenta")); const from = await at("Cuenta"), to = await at("Admin"), y = from.y + from.height / 2;
  const path = admin.evaluate(() => new Promise((done) => { const seen = new Set(), start = performance.now(), look = () => { const node = document.querySelector("[data-marca]"); if (node) seen.add(Math.round(node.getBoundingClientRect().left)); if (node && performance.now() - start < 900) requestAnimationFrame(look); else done(seen.size); }; look(); }));
  await admin.locator("[data-tabs] a", { hasText: "Admin" }).click(); const steps = await path; await admin.waitForURL("**/es/admin"); check("la marca se desliza al cambiar", steps > 5, String(steps));
  await admin.goto(`${base}/es/cuenta`, { waitUntil: "networkidle" }); await admin.waitForTimeout(300); await admin.evaluate(() => { window.sigue = true; });
  const now = await at("Cuenta"); await admin.mouse.move(now.x + now.width / 2, y); await admin.mouse.down(); for (let i = 1; i <= 10; i++) { await admin.mouse.move(now.x + now.width / 2 + (i / 10) * (to.x - now.x), y); await admin.waitForTimeout(16); }
  check("la marca sigue al arrastrarla", Math.abs((await mark())[0] - to.x) < 25); await admin.mouse.up(); await admin.waitForURL("**/es/admin"); await admin.waitForTimeout(500); check("al soltarla abre esa página, sin recargar", await admin.locator("[data-admin]").isVisible() && await admin.evaluate(() => window.sigue === true)); await shot(admin, "admin-botones");
  await admin.getByRole("button", { name: "Salir" }).click(); const box = admin.getByRole("dialog"); await admin.waitForTimeout(400); await admin.screenshot({ path: path_("salir") }); check("salir pregunta antes", await box.getByRole("heading", { name: "¿Quieres salir?" }).isVisible()); const found = await accessibility(admin); check("accesibilidad de la confirmación", !found.length, `\n${found.join("\n")}`);
  await admin.keyboard.press("Escape"); await box.waitFor({ state: "detached" }); check("Escape la cierra y sigue dentro", admin.url().endsWith("/es/admin")); await admin.getByRole("button", { name: "Salir" }).click(); await box.getByRole("button", { name: "Salir" }).click(); await admin.waitForURL(`${base}/es`); await admin.goto(`${base}/es/cuenta`); check("al confirmar cierra la sesión", admin.url().includes("/entrar"));
  for (const width of [390, 320]) for (const url of ["/es/cuenta", "/en/cuenta"]) { await page.setViewportSize({ width, height: 844 }); await page.goto(base + url, { waitUntil: "networkidle" }); const extra = await over(page); check(`sin desplazamiento horizontal ${width} ${url}`, extra <= 0, `${extra} px`); if (width === 390) await shot(page, `cuenta-390${url.replaceAll("/", "-")}`); }
}

async function flows() {
  const anon = await context(), visitor = await anon.newPage();
  await visitor.goto(`${base}/es/cuenta`); check("sin sesión, la cuenta pide entrar", visitor.url().includes("/es/entrar"));
  await visitor.goto(`${base}/es/admin`); check("sin sesión, el panel pide entrar", decodeURIComponent(visitor.url()).includes("/es/entrar?volver=/es/admin"));
  check("los datos personales piden sesión", (await fetch(`${base}/api/cuenta/datos`)).status === 401);
  await shot(visitor, "entrar");
  await visitor.goto(`${base}/es/entrar?volver=https://malo.test`); check("el destino externo se ignora", !(await visitor.content()).includes('back":"https://malo'));

  const ana = await context(), { page, link } = await signIn(ana, "ana@browscreen.test");
  check("entrar con el enlace", await page.getByRole("heading", { name: "Tu cuenta", level: 1 }).isVisible());
  const cookie = (await ana.cookies()).find((item) => item.name.includes("session_token"));
  check("cookie de sesión protegida", cookie?.httpOnly && cookie.sameSite === "Lax");
  await visitor.goto(link); await visitor.getByRole("link", { name: "Entrar", exact: true }).click(); await visitor.waitForURL("**/es/entrar?error=*");
  check("el enlace solo sirve una vez", await visitor.getByText("El enlace ha caducado").isVisible());
  await page.fill("#name", "Ana <b>"); await page.getByRole("button", { name: "Guardar" }).click(); await page.waitForURL("**aviso=guardado");
  check("guardar el nombre", await page.getByRole("heading", { name: "Hola, Ana <b>" }).isVisible());
  const response = await page.goto(`${base}/es/admin`); check("el panel no existe para los demás", response.status() === 404 || await page.getByText("Esta pantalla está apagada").isVisible());
  check("exportar tampoco existe para los demás", await page.evaluate(() => fetch("/api/admin/exportar?que=cuentas").then((r) => r.status)) === 404);
  await page.goto(`${base}/es/admin`); check("el panel no enseña nada a los demás", !(await page.content()).includes("Cómo va"));

  const second = await context(), { page: other } = await signIn(second, "ANA@browscreen.test");
  check("las mayúsculas no crean otra cuenta", await other.getByRole("heading", { name: "Hola, Ana <b>" }).isVisible());
  await page.goto(`${base}/es/cuenta`); await page.getByRole("button", { name: "Cerrar las demás" }).click(); await page.waitForURL("**aviso=cerradas#sesiones");
  check("confirmación junto a las sesiones", await page.locator("#sesiones [role=status]").isVisible());
  await other.goto(`${base}/es/cuenta`); check("cerrar las demás sesiones", other.url().includes("/entrar"));

  await second.close();
  const copy = await page.evaluate(() => fetch("/api/cuenta/datos").then((r) => r.json()));
  check("copia de datos completa y sin claves", copy.profile.email === "ana@browscreen.test" && copy.sessions.length === 1 && !JSON.stringify(copy).includes("token"));

  const mio = await context(), { page: admin } = await signIn(mio, owner, "/es/admin"); ownerPage = await mio.newPage();
  check("rechaza eventos de otra web", await event(0, view({ path: "/es" }), { origin: "https://malo.test" }) === 403);
  check("rechaza lo que no reconoce", await event(0, { events: [{ type: "action", name: "inventada" }, { type: "vital", path: "/es", name: "LCP", rating: "x" }, null, 3] }) === 400 && await event(0, "{") === 400 && await event(0, "null") === 400 && await event(0, { events: [] }) === 400 && await event(0, { events: Array(26).fill({ type: "view", path: "/es" }) }) === 400);
  check("cuenta una visita", await event(0, view({ path: "/en/help", entry: true, device: "movil", referrer: "https://www.ejemplo.test/secreto?q=1", campaign: "reddit / lanzamiento" }), { "x-vercel-ip-country": "MX" }) === 204);
  check("cuenta lo que pasa en la página", await event(0, { events: [{ type: "leave", path: "/en/help", seconds: 90, end: true }, { type: "action", name: "compartir" }, { type: "vital", path: "/es", name: "LCP", rating: "good", device: "movil" }, { type: "error", path: "/es/help", name: "TypeError", message: "ana@browscreen.test" }, { type: "view", path: "/es/inventada" }] }) === 204);
  await event(0, view({ path: "/es" }), { "user-agent": "Googlebot" });
  const download = await fetch(`${base}/api/descarga`, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 Chrome" } });
  check("la descarga lleva al instalador", download.status === 302 && download.headers.get("location").endsWith("Browscreen.exe"));
  // En la página de verdad: pulsar, bajar hasta el final e irse.
  await visitor.goto(`${base}/es/descargar`, { waitUntil: "networkidle" }); await visitor.getByRole("link", { name: "Ensayar la instalación" }).click(); await visitor.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await visitor.waitForTimeout(900);
  await visitor.goto(`${base}/es/cambios`, { waitUntil: "networkidle" }); check("la web pública no pone cookies", !(await anon.cookies()).length, JSON.stringify(await anon.cookies()));

  await admin.goto(`${base}/es/admin`); const text = await admin.locator("main").innerText();
  await panel(admin);
  check("el propietario ve su panel", /2 en total/i.test(text), text.slice(0, 300));
  check("sin ingresos ni planes", !/ingreso|PRO\b|€/i.test(text));
  check("visitas, origen y descarga contados", text.includes("/help") && text.includes("/cambios") && text.includes("ejemplo.test") && !text.includes("secreto") && /DESCARGAS\n1\n|Descargas\n1\n/.test(text), text.slice(0, 500));
  check("el robot no cuenta", !/Portada/.test(text));
  await shot(admin, "admin-real");
  await admin.goto(`${base}/es/admin/cuentas`); await admin.fill("[name=buscar]", "ana@"); await admin.keyboard.press("Enter"); await admin.waitForURL("**buscar=ana*"); check("buscar cuentas", await admin.locator("#cuentas li").count() === 1);
  await visitor.goto("about:blank"); await ownerPage.close();
  await roles(admin, page);
  await admin.goto(`${base}/es/admin?datos=ejemplo&dias=90`); check("el ejemplo está avisado", await admin.getByText("Datos inventados").isVisible());
  await admin.waitForTimeout(700); await shot(admin, "admin-ejemplo");
  const chart = admin.locator("[role=slider]").first(); await chart.focus(); await admin.keyboard.press("Home"); check("la gráfica se recorre con teclado", await chart.getAttribute("aria-valuenow") === "0");
  for (const width of [820, 390, 320]) for (const url of ["/es/admin?datos=ejemplo", "/es/admin/visitas?datos=ejemplo", "/es/admin/uso?datos=ejemplo", "/es/admin/buscadores?datos=ejemplo", "/es/admin/cuentas", "/es/admin/estado?datos=ejemplo", "/es/cuenta", "/en/cuenta"]) {
    await admin.setViewportSize({ width, height: 844 }); await admin.goto(base + url, { waitUntil: "networkidle" }); const extra = await over(admin); check(`sin desplazamiento horizontal ${width} ${url}`, extra <= 0, `${extra} px`);
    if (width === 390) { await admin.waitForTimeout(500); await shot(admin, `390${url.split("?")[0].replaceAll("/", "-")}`); }
  }

  await admin.setViewportSize({ width: 1440, height: 900 });
  for (const url of ["/es/admin?datos=ejemplo", "/es/admin/visitas?datos=ejemplo", "/es/admin/uso?datos=ejemplo", "/es/admin/buscadores?datos=ejemplo", "/es/admin/cuentas", "/es/admin/estado?datos=ejemplo", "/es/cuenta"]) { await admin.goto(base + url, { waitUntil: "networkidle" }); await admin.waitForTimeout(500); await shot(admin, url.split("?")[0].slice(4).replaceAll("/", "-")); const found = await accessibility(admin); check(`accesibilidad ${url}`, !found.length, `\n${found.join("\n")}`); }
  await visitor.goto(`${base}/es/entrar`, { waitUntil: "networkidle" }); const found = await accessibility(visitor); check("accesibilidad /es/entrar", !found.length, `\n${found.join("\n")}`);
  await page.goto(`${base}/es/cuenta`); await page.waitForLoadState("networkidle"); await shot(page, "cuenta");
  await erase(page, "otra@browscreen.test"); await page.waitForURL("**aviso=distinto*"); check("borrar exige el correo correcto", await page.getByText("El correo no coincide").isVisible());
  await erase(page, "ana@browscreen.test"); await page.waitForURL("**/entrar?aviso=borrada");
  await admin.setViewportSize({ width: 1440, height: 900 }); await admin.goto(`${base}/es/admin`); const after = await admin.locator("main").innerText();
  check("al borrar la cuenta sale del panel", !after.includes("ana@browscreen.test"));

  const codes = []; for (let i = 0; i < 8; i++) codes.push((await fetch(`${base}/api/auth/sign-in/magic-link`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ email: `x${i}@browscreen.test` }) })).status);
  check("límite de intentos al entrar", codes.includes(429), codes.join());
}

try {
  browser = await chromium.launch({ executablePath: path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe"), args: [`--user-agent=${AGENT}`] });
  await start();
  if (part === "admin") {
    const { page } = await signIn(await context(), owner, "/es/admin");
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      if (width < 901) await page.getByRole("button", { name: "Menú de administración" }).click();
      await page.waitForLoadState("networkidle");
      await page.keyboard.press("/");
      await page.locator(".admin-search input:focus").waitFor();
      check("buscar " + width, await page.locator(".admin-search input").evaluate(el => el === document.activeElement));
      await page.locator("#admin-links a", { hasText: "Cuentas" }).click();
      await page.waitForURL("**/admin/cuentas");
      await page.locator(".admin-head").waitFor();
      check("ancho " + width, await over(page) <= 0);
      await page.screenshot({path: path_("panel-" + width)});
      await page.goto(base + "/es/admin");
    }
    // Con los datos retenidos: lo pulsado se marca en el acto y sale el esqueleto. Al llegar, desaparece.
    await page.setViewportSize({ width: 1440, height: 850 }); await page.goto(base + "/es/admin/uso", { waitUntil: "networkidle" });
    check("grupos sin desplegar", await page.locator("#admin-links details").count() === 0 && await page.locator("#admin-links [role=group]").count() === 4);
    let free; const held = new Promise((r) => (free = r)); let hold = true;
    await page.route("**/es/admin/**", async (route) => { if (hold && route.request().headers().rsc) await held; await route.continue(); });
    const quick = (selector) => page.evaluate((css) => new Promise((r) => { document.querySelector(css).click(); requestAnimationFrame(() => requestAnimationFrame(() => r(getComputedStyle(document.querySelector(css)).backgroundColor + "|" + document.querySelector(css).getAttribute("aria-current")))); }), selector);
    check("la sección se marca al pulsar", (await quick('#admin-links a[href$="/admin/visitas"]')).endsWith("|page") && await page.locator("#admin-links a[aria-current]").count() === 1);
    await page.locator(".admin-esqueleto").waitFor(); check("esqueleto con su título", await page.locator(".admin-esqueleto h1").innerText() === "Visitas" && await page.locator(".admin-content h1:visible").count() === 1);
    await page.screenshot({ path: path_("panel-esqueleto") }); free(); hold = false;
    await page.waitForURL("**/admin/visitas"); await page.locator(".admin-esqueleto").waitFor({ state: "detached" }); check("los datos sustituyen al esqueleto", await page.locator(".admin-head h1").innerText() === "Visitas");
    let go; const again = new Promise((r) => (go = r)); await page.unroute("**/es/admin/**");
    await page.route("**/es/admin/**", async (route) => { if (route.request().headers().rsc) await again; await route.continue(); });
    await quick('.admin-head nav a[href*="dias=7"]'); await page.locator(".admin-esqueleto").waitFor(); await page.waitForTimeout(200);
    check("el periodo se marca al pulsar", await page.locator('.admin-head nav a[href*="dias=7"]').evaluate((node) => getComputedStyle(node).backgroundColor) !== await page.locator(".admin-head nav a[aria-current]").evaluate((node) => getComputedStyle(node).backgroundColor) && await page.locator(".admin-head").isVisible());
    await page.screenshot({ path: path_("panel-periodo") }); go(); await page.waitForURL("**dias=7**"); await page.locator(".admin-esqueleto").waitFor({ state: "detached" }); await page.unroute("**/es/admin/**");
    await page.goBack(); await page.waitForURL("**/admin/visitas"); check("volver atrás no deja nada a medias", await page.locator(".admin-esqueleto, [data-pulsado]").count() === 0);
    await page.locator('#admin-links a[href*="/cuentas"]').click(); await page.waitForURL("**/admin/cuentas"); await page.locator("#contenido .admin-content input[type=search]").fill("nadie"); await page.keyboard.press("Enter"); await page.waitForURL("**buscar=nadie**"); await page.getByText("No hay cuentas que coincidan").waitFor(); check("buscar cuentas sin recargar", true);
    await page.goto(base + "/es/admin/buscadores"); check("buscadores dados de alta", !(await page.locator(".admin-content").innerText()).includes("Bing Webmaster Tools verificado · Pendiente"));
    const marked = await page.evaluate(() => { const get = (css) => { const node = document.querySelector(css), look = node && getComputedStyle(node); return look && [look.fontWeight, look.userSelect]; }; return { here: get("#admin-links a[aria-current]"), other: get("#admin-links a[href*='/visitas']") }; });
    check("la sección actual va en negrita y no se selecciona el texto", marked.here?.join() === "700,none" && Number(marked.other?.[0]) < 700, JSON.stringify(marked));
    await page.screenshot({ path: path_("panel-buscadores") });
    await page.goto(base + "/es/admin/cuentas"); await page.waitForLoadState("networkidle"); const look = (css) => page.locator(css).evaluate((node) => { const s = getComputedStyle(node); return [s.backgroundColor, s.borderRadius, s.height, s.fontWeight, s.fontSize].join(); });
    check("los dos buscadores son iguales", await look(".admin-search input") === await look(".admin-content input[type=search]"), await look(".admin-search input") + " " + await look(".admin-content input[type=search]"));
    await page.locator(".admin-search input").fill("ana"); await page.waitForTimeout(400); await page.screenshot({ path: path_("panel-buscar") });
  }
  if (!["admin", "licencias", "pasos", "correo"].includes(part)) await flows();
  if (part === "pasos" || !part) await twoSteps();
  if (part === "correo" || !part) await mail();
  if (part === "licencias" || !part) { const c = await context({ extraHTTPHeaders: { "x-forwarded-for": "192.0.2.8" } }); await signIn(c, owner, "/es/admin"); await pages(c); await licenses(); await reports(c); }
  check("sin errores en la consola", !errors.length, `\n${[...new Set(errors)].join("\n")}`);
} catch (error) { check("recorrido completo", false, `${error.message}\n${log.slice(-2500)}`); }
finally { await browser?.close(); if (server) await stop(); rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
console.log(failed ? `${failed} fallos` : "Todo en PASS");
process.exitCode = failed ? 1 : 0;
