/** El motor de Safari, en este PC. No sustituye a un Mac o un iPhone: comparte el motor, no la gráfica, los gestos ni las barras. */
import { createRequire } from "node:module";
import path from "node:path";
import { routes } from "../src/i18n/languagePath.ts";

const base = process.argv[2] ?? "http://localhost:3000", tools = path.resolve(import.meta.dirname, "../../tests/browser-test");
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(tools, "engines");
const { webkit } = createRequire(path.join(tools, "x.js"))("playwright"), browser = await webkit.launch();
let failed = 0; const check = (name, ok, extra = "") => { console.log(ok ? "PASS" : "FALLO", name, ok ? "" : extra); if (!ok) failed++; };
const paths = (locale) => ["", "/descargar", "/help", "/help/test", "/cambios", "/privacidad", "/condiciones", "/legal", ...Object.values(routes).map((route) => route[locale])];
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = [];
    page.on("pageerror", (error) => errors.push(`${page.url()} ${error.message}`)); page.on("console", (message) => { if (message.type() === "error") errors.push(`${page.url()} ${message.text()}`); });
    const wide = [], blank = [];
    for (const locale of ["es", "en"]) for (const url of paths(locale)) {
      await page.goto(`${base}/${locale}${url}`, { waitUntil: "load" }); await page.waitForTimeout(250);
      const seen = await page.evaluate(() => { const title = document.querySelector("h1"); return { over: document.documentElement.scrollWidth - innerWidth, text: document.querySelector("main").innerText.length, title: Boolean(title?.textContent) }; });
      if (seen.over > 0) wide.push(`/${locale}${url} ${seen.over} px`); if (!seen.title || seen.text < 40) blank.push(`/${locale}${url} ${seen.text}`);
    }
    check(`${width}: ninguna página se sale por los lados`, !wide.length, wide.join(" · ")); check(`${width}: todas tienen título y texto`, !blank.length, blank.join(" · "));
    await page.goto(`${base}/es`, { waitUntil: "load" });
    const gpu = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2"))), scene = await page.locator("main canvas[data-ready]").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (gpu) check(`${width}: sale el 3D`, scene); else console.log(`PENDIENTE ${width}: este WebKit no tiene WebGL, el 3D no se puede ver aquí`);
    const bar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth); check(`${width}: solo se ve nuestra barra de scroll`, bar === 0, `${bar} px`);
    if (width < 500) {
      const menu = page.locator("button[aria-controls=mobile-nav]"); await menu.click(); await page.locator("#mobile-nav").waitFor(); await page.keyboard.press("Escape"); await page.waitForTimeout(400);
      check("el menú se abre y se cierra", await menu.getAttribute("aria-expanded") === "false");
    }
    await page.locator("[data-ask='2'] button").scrollIntoViewIfNeeded(); await page.waitForTimeout(600);
    const tall = page.evaluate(async () => { const seen = new Set(), from = performance.now(); while (performance.now() - from < 1500) { seen.add(document.documentElement.scrollHeight); await new Promise(requestAnimationFrame); } return [...seen]; });
    await page.locator("[data-ask='2'] button").click();
    check(`${width}: se abre una duda`, await page.locator("#respuesta-2").waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false));
    const heights = await tall; check(`${width}: abrir una duda no cambia el alto de la página`, heights.length === 1, heights.join(" "));
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await page.waitForTimeout(900);
    const end = await page.evaluate(() => Math.round(document.documentElement.scrollHeight - innerHeight - scrollY)); check(`${width}: el pie se queda quieto`, Math.abs(end) <= 1, `${end} px`);
    if (process.argv[3]) { await page.goto(`${base}/es`); await page.waitForTimeout(3000); await page.screenshot({ path: path.join(process.argv[3], `safari-${width}.png`) }); }
    check(`${width}: sin errores`, !errors.length, `\n${[...new Set(errors)].slice(0, 8).join("\n")}`); await context.close();
  }
} finally { await browser.close(); }
console.log(failed ? `${failed} fallos` : "Todo en PASS"); process.exitCode = failed ? 1 : 0;
