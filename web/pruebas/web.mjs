/* Prueba la web ya compilada. Antes: npm run build y npm start. Uso: node pruebas/web.mjs [url] */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { accessibility } from "./axe.mjs";
import { isReserved, validName } from "../src/config/names.ts";
import { routes as guides } from "../src/i18n/languagePath.ts";

const base = process.argv[2] ?? "http://localhost:3000";
const tools = path.resolve(import.meta.dirname, "../../tests/browser-test");
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const shell = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
const browser = await chromium.launch({ executablePath: path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe"), args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const out = path.join(import.meta.dirname, "salida");
mkdirSync(out, { recursive: true });

let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FALLO"} ${name} ${ok ? "" : extra}`); };
const errors = [];
async function open(url, options = {}, graphics = true) {
  const context = await browser.newContext({ locale: "es-ES", viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  // Para medir anchos basta el HTML con el dibujo. La prueba guests exige los lienzos reales.
  if (!graphics) await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === "webgl2" ? null : get.call(this, type, ...args);
    };
  });
  page.on("pageerror", (error) => errors.push(`${url} ${error.message}`));
  page.on("console", (message) => message.type() === "error" && !url.includes("no-existe") && errors.push(`${url} ${message.text()}`));
  const response = await page.goto(base + url, { waitUntil: "networkidle" });
  return { page, response, context };
}
async function layouts() {
  const common = ["", "/descargar", "/help", "/privacidad", "/condiciones", "/legal", "/cambios"], guides = { es: ["/guias", "/tele-como-segundo-monitor", "/portatil-como-segundo-monitor"], en: ["/guides", "/tv-as-second-monitor", "/laptop-as-second-monitor"] };
  for (const [width, height] of [[1440, 900], [820, 1180], [390, 844], [320, 640]]) {
    for (const locale of ["es", "en"]) for (const page of [...common, ...guides[locale]]) {
      const { page: tab, context } = await open(`/${locale}${page}`, { viewport: { width, height } }, false);
      const over = await tab.evaluate(() => {
        document.body.style.overflowX = "visible";
        return document.documentElement.scrollWidth - innerWidth;
      });
      check(`sin desplazamiento horizontal ${width} /${locale}${page}`, over <= 0, `${over} px`);
      if (locale === "es" || (page === "" && width === 390)) {
        await tab.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
        await tab.waitForTimeout(500);
        if (width !== 320) await tab.screenshot({ path: path.join(out, `${width}-${locale}${page.replace("/", "-")}.jpg`), fullPage: true, type: "jpeg", quality: 80 });
      }
      await context.close();
    }
  }
}
async function access() {
  for (const url of ["", "/descargar", "/help", "/privacidad", "/condiciones", "/legal", "/cambios", "/guias", "/tele-como-segundo-monitor", "/no-existe"]) {
    const { page, context } = await open(`/es${url}`, { reducedMotion: "reduce" });
    const found = await accessibility(page); check(`accesibilidad /es${url}`, !found.length, `\n${found.join("\n")}`); await context.close();
  }
}
/** El muñeco de cada página interior sale en ancho y no se carga en el móvil. */
async function guests() {
  for (const url of ["/descargar", "/help", "/cambios", "/privacidad", "/condiciones", "/legal", "/segundo-monitor-inalambrico", "/no-existe"]) {
    const { page, context } = await open(`/es${url}`), ready = (canvas) => canvas.waitFor({ timeout: 20_000 }).then(() => true, () => false), numbers = page.locator(".group\\/pasos");
    check(`muñeco en ${url}`, await ready(page.locator("main canvas[data-ready]").first()));
    // Las guías llevan además los números 1, 2 y 3, en su propio lienzo.
    if (await numbers.count()) check(`números en ${url}`, await ready(numbers.locator("canvas[data-ready]")) && await page.locator("main canvas[data-ready]").count() === 2);
    await context.close();
  }
  for (const graphics of [true, false]) {
    const { page, context } = await open("/es/tele-como-segundo-monitor", { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: "reduce" }, graphics);
    const steps = page.locator("ol").filter({ has: page.locator("[data-numero]") });
    await steps.scrollIntoViewIfNeeded();
    const headings = await steps.ariaSnapshot();
    check("tres pasos numerados en el lector", [1, 2, 3].every(n => headings.includes('heading "' + n + '. ')) && await steps.getByRole("listitem").count() === 3);
    check("se distingue la guia al pulsar Descargar", await page.locator('[data-cuenta="guia-tv"]').count() === 1);
    if (graphics) {
      const canvas = page.locator("main canvas[data-ready]").last();
      await canvas.waitFor({ timeout: 20000 });
      check("lienzo de pasos en movil a escala 1", await canvas.evaluate(el => el.width === el.clientWidth && el.width > 0));
    } else {
      check("sin 3D se ven los tres numeros", await steps.locator("[data-numero] span:visible").count() === 3);
    }
    await context.close();
  }
  const slow = await chromium.launch({ executablePath: path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe") }), plain = await slow.newPage(); await plain.goto(`${base}/es/descargar`); await plain.waitForTimeout(2500);
  check("sin tarjeta gráfica no se carga el 3D", await plain.locator("canvas").count() === 0 && await plain.getByRole("heading", { level: 1 }).isVisible()); await slow.close();
  const { page, context } = await open("/es/help", { viewport: { width: 390, height: 844 } }); check("en móvil no se carga el muñeco", await page.locator("main canvas").count() === 0); await context.close();
}
/** Bajando por la ayuda, el índice marca en negrita lo que se lee. */
async function index() {
  const { page, context } = await open("/es/help", { reducedMotion: "reduce" }), nav = page.locator("main nav"), ids = await page.$$eval("main section[id]", (all) => all.map((item) => item.id)), marked = () => nav.locator("a[aria-current]").evaluateAll((all) => all.map((item) => `${item.hash.slice(1)} ${getComputedStyle(item).fontWeight}`).join());
  const wrong = []; for (const id of ids) { await page.evaluate((to) => document.getElementById(to).scrollIntoView({ behavior: "instant" }), id); await page.waitForTimeout(150); if (await marked() !== `${id} 700`) wrong.push(`${id}: ${await marked()}`); } check("el índice sigue al scroll", ids.length > 5 && !wrong.length, wrong.join(" | "));
  const size = () => nav.evaluate((node) => node.offsetHeight), tall = await size(); await nav.getByRole("link", { name: "El mando no responde" }).click(); await page.waitForTimeout(300); check("al pulsar marca ese apartado sin mover el índice", await marked() === "mando 700" && await size() === tall, await marked()); await context.close();
}
async function header() {
  for (const width of [1920, 1024, 768, 390, 320]) {
    const { page, context } = await open("/es", { viewport: { width, height: 900 } });
    const nav = page.locator("header nav"), full = await nav.boundingBox();
    // El fondo del logo sobresale a propósito por la izquierda: su margen negativo no cuenta.
    const inside = () => nav.evaluate((node) => { const b = node.getBoundingClientRect(); return [...node.querySelectorAll("a")].filter((a) => a.offsetParent).every((a) => { const r = a.getBoundingClientRect(); return r.left >= b.left + Math.min(0, parseFloat(getComputedStyle(a).marginLeft)) - 1 && r.right <= b.right + 1; }) && node.scrollWidth <= node.clientWidth + 1 && [...node.querySelectorAll("a")].every((a) => a.offsetHeight < 60); });
    check(`cabecera arriba ${width}`, await inside());
    await page.mouse.wheel(0, 700); await page.waitForTimeout(900);
    const bar = await nav.boundingBox();
    check(`cabecera flotante y centrada ${width}`, await nav.getAttribute("data-floating") === "true" && bar.y > 5 && bar.y < 20 && Math.abs(bar.x * 2 + bar.width - await page.evaluate(() => document.documentElement.clientWidth)) < 2 && (width < 1000 || bar.width < full.width * 0.9) && await inside(), JSON.stringify(bar));
    await page.screenshot({ path: path.join(out, `cabecera-${width}.jpg`), type: "jpeg", clip: { x: 0, y: 0, width, height: 300 } });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    let back;
    const same = () => Math.abs(back.width - full.width) < 1 && Math.abs(back.y - full.y) < 1;
    for (let i = 0; i < 40; i++) { back = await nav.boundingBox(); if (same()) break; await page.waitForTimeout(100); }
    check(`al subir vuelve a su forma ${width}`, same(), JSON.stringify(back));
    await context.close();
  }
}
/** Sitemap, robots, manifiesto y etiquetas de cada página pública. Si se añade una página, aquí se comprueba sola. */
async function search() {
  const read = async (url) => { const response = await fetch(base + url); return { ok: response.ok, text: await response.text() }; };
  const map = await read("/sitemap.xml"), urls = [...map.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((item) => new URL(item[1]));
  const folder = path.resolve(import.meta.dirname, "../src/app/[locale]/(site)"), pages = readdirSync(folder, { recursive: true }).filter((file) => /(^|[\\/])page\.tsx$/.test(file) && !file.includes("[") && !/^export \{/m.test(readFileSync(path.join(folder, file), "utf8"))), { routes: named } = await import("../src/i18n/languagePath.ts"), guides = Object.values(named);
  check("el sitemap tiene todas las páginas públicas en los dos idiomas", map.ok && guides.length === 14 && urls.length === (pages.length + guides.length) * 2 && new Set(urls.map(String)).size === urls.length, `${urls.length} de ${(pages.length + guides.length) * 2}`);
  check("el sitemap enlaza los idiomas", (map.text.match(/hreflang="x-default"/g) ?? []).length === urls.length);
  const images = [...new Set([...map.text.matchAll(/<image:loc>([^<]+)</g)].map((item) => new URL(item[1]).pathname))], broken = (await Promise.all(images.map(async (url) => ((await fetch(base + url)).ok ? null : url)))).filter(Boolean);
  check("cada página del sitemap lleva fecha e imagen", (map.text.match(/<lastmod>/g) ?? []).length === urls.length && (map.text.match(/<image:loc>/g) ?? []).length === urls.length && images.length > 30 && !broken.length, broken.join());
  const seen = new Set(), plainText = (value = "") => value.replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
  for (const { href, pathname } of urls) {
    const { ok, text } = await read(pathname), tag = (pattern) => text.match(pattern)?.[1];
    const title = tag(/<title>([^<]+)</), description = tag(/name="description" content="([^"]+)"/), key = `${title}|${description}`, once = !seen.has(key); seen.add(key);
    check(`largo del título y la descripción de ${pathname}`, plainText(title).length <= 60 && plainText(description).length >= 70 && plainText(description).length <= 160, `${plainText(title).length} y ${plainText(description).length}`);
    check(`etiquetas de ${pathname}`, ok && title && description && once && tag(/rel="canonical" href="([^"]+)"/) === href && tag(/property="og:url" content="([^"]+)"/) === href && /hrefLang="x-default"/i.test(text) && text.includes('property="og:image"') && (text.match(/<h1/g) ?? []).length === 1, key);
  }
  const data = (await read("/es")).text.match(/application\/ld\+json">([^<]+)</)?.[1]; check("datos para buscadores", JSON.parse(data ?? "{}")["@graph"]?.length === 3);
  const guide = JSON.parse((await read("/es/tele-como-segundo-monitor")).text.match(/application\/ld\+json">([^<]+)</)[1])["@graph"].map((item) => item["@type"]).join(); check("datos de cada guía", guide === "BreadcrumbList,Article,FAQPage", guide);
  for (const [url, types] of [["/es/descargar", "BreadcrumbList,SoftwareApplication"], ["/en/help", "BreadcrumbList,FAQPage"], ["/es/cambios", "BreadcrumbList"]]) { const found = JSON.parse((await read(url)).text.match(/application\/ld\+json">([^<]+)</)?.[1] ?? "{}")["@graph"]?.map((item) => item["@type"]).join(); check(`datos de ${url}`, found === types, found); }
  const llms = await fetch(`${base}/llms.txt`); check("resumen para asistentes", llms.ok && llms.headers.get("x-robots-tag") === "noindex" && /^text\/plain/.test(llms.headers.get("content-type")));
  const crossed = await fetch(`${base}/en/guias`, { redirect: "manual" }), plain = await fetch(`${base}/guias`, { redirect: "manual", headers: { "accept-language": "en" } }); check("una guía con el nombre del otro idioma lleva a la suya", crossed.status === 308 && /\/en\/guides$/.test(crossed.headers.get("location")) && /\/en\/guides$/.test(plain.headers.get("location")));
  const manifest = await read("/manifest.webmanifest"), icons = JSON.parse(manifest.text).icons; check("manifiesto e iconos", manifest.ok && (await Promise.all(icons.map((icon) => fetch(base + icon.src)))).every((icon) => icon.ok));
  // Con SITE_PUBLISHED=true al compilar, robots abre la web. Sin él, la cierra.
  const robots = (await read("/robots.txt")).text, open = /^Allow: \/$/m.test(robots); check(open ? "robots abierto con sitemap" : "robots cerrado sin publicar", open ? /^Sitemap: .+\/sitemap\.xml$/m.test(robots) && !(await read("/es")).text.includes("noindex") : /^Disallow: \/$/m.test(robots), robots);
}
async function routes() {
  const get = (url, lang) => fetch(base + url, { redirect: "manual", headers: { "accept-language": lang } });
  for (const [url, lang, to] of [["/", "es-ES,es;q=0.9", "/es"], ["/", "en-GB,en;q=0.9", "/en"], ["/", "fr", "/en"], ["/", "ca-ES,ca;q=0.9", "/es"], ["/", "de-DE,es;q=0.8", "/es"], ["/", "", "/es"], ["/help", "en", "/en/help"], ["/help", "es", "/es/ayuda"], ["/descargar", "en", "/en/download"], ["/un-nombre-libre", "en", "/en/un-nombre-libre"], ["/apio", "es", "/es/apio"]]) {
    const response = await get(url, lang), where = response.headers.get("location") ?? "";
    check(`${url} con ${lang} lleva a ${to}`, response.status === 307 && new URL(where, base).pathname === to, `${response.status} ${where}`);
  }
  for (const [url, to] of [["/es/legal", "/es/aviso-legal"], ["/en/cuenta", "/en/account"], ["/es/help", "/es/ayuda"], ["/en/descargar?x=1", "/en/download?x=1"]]) {
    const response = await get(url, "es"), where = response.headers.get("location") ?? "", found = new URL(where, base);
    check(`${url} lleva a ${to}`, response.status === 308 && found.pathname + found.search === to, `${response.status} ${where}`);
  }
  // Un enlace personalizado no puede tapar una página. Si añades una, apúntala en src/config/names.ts.
  const pagesIn = (dir) => readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory()).flatMap((x) => (x.name.startsWith("(") ? pagesIn(path.join(dir, x.name)) : x.name.startsWith("[") ? [] : [x.name]));
  const own = [...pagesIn(path.resolve(import.meta.dirname, "../src/app/[locale]")), ...Object.values(guides).flatMap((x) => [x.es.slice(1), x.en.slice(1)])], loose = own.filter((name) => validName(name) && !isReserved(name));
  check("las páginas están reservadas", own.length > 15 && !loose.length, loose.join());
  for (const url of ["/es/no-existe", "/en/no-existe", "/fr"]) { const response = await fetch(base + url); check(`404 en ${url}`, response.status === 404, String(response.status)); }
  const { page, context } = await open("/en/no-existe");
  check("el 404 usa el idioma de la ruta", await page.getByRole("heading", { name: "This screen is off" }).isVisible());
  await context.close();
  const html = await (await fetch(`${base}/es`)).text();
  check("sin publicar no se indexa", /name="robots" content="noindex/.test(html) && /Disallow: \/\s/.test(await (await fetch(`${base}/robots.txt`)).text() + "\n"));
  check("marca nueva en cabecera, pie e iconos", (html.match(/\/brand\/marca\.svg/g) ?? []).length >= 2 && (await (await fetch(`${base}/icon.svg`)).text()) === (await (await fetch(`${base}/brand/marca.svg`)).text()) && (await fetch(`${base}/favicon.ico`)).ok && (await fetch(`${base}/apple-icon.png`)).ok);
  check("imagen para redes", (await fetch(`${base}/social/es/home.png`)).ok && html.includes("/social/es/home.png"));
  // Todos los enlaces internos responden y los fragmentos existen.
  const { page: home, context: other } = await open("/es");
  const links = await home.$$eval("a[href]", (items) => [...new Set(items.map((item) => item.href))]);
  for (const link of links.filter((item) => item.startsWith(base))) {
    const response = await fetch(link), hash = new URL(link).hash.slice(1);
    check(`enlace ${link.replace(base, "")}`, response.ok && (!hash || (await response.text()).includes(`id="${hash}"`)), String(response.status));
  }
  await home.getByRole("button", { name: "Idioma" }).first().click(); await home.getByRole("link", { name: "English" }).first().click(); await home.waitForURL("**/en");
  check("cambio de idioma", await home.locator("html").getAttribute("lang") === "en");
  await other.close();
}
for (const test of [layouts, access, header, guests, index, search, routes].filter((item) => !process.argv[3] || process.argv[3].split(",").includes(item.name))) {
  try { await test(); }
  catch (error) {
    check(test.name, false, error.message);
    for (const context of browser.contexts()) await context.close();
  }
}
check("sin errores en la consola", !errors.length, `\n${[...new Set(errors)].join("\n")}`);
await browser.close();
console.log(failed ? `${failed} fallos` : "Todo en PASS");
process.exitCode = failed ? 1 : 0;
