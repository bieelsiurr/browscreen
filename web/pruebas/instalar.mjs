/* Recorre el ensayo de instalación de /descargar con el teclado, en dos idiomas y tres tamaños. Uso: node pruebas/instalar.mjs URL */
import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3114", web = path.resolve(import.meta.dirname, ".."), out = path.join(web, "pruebas/salida"), tools = path.join(web, "../tests/browser-test");
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright"), axe = createRequire(path.join(web, "x.js")).resolve("axe-core/axe.min.js");
const shell = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
mkdirSync(out, { recursive: true });
let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FALLO"} ${name} ${ok ? "" : extra}`); };
const browser = await chromium.launch({ executablePath: path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe") });
const words = { es: ["Ensayo de la instalación", "Abrir archivo", "Más información", "Ejecutar de todas formas", "Instalar", "Repetir el ensayo"], en: ["Installation rehearsal", "Open file", "More info", "Run anyway", "Install", "Rehearse again"] };
try {
  await Promise.all([["es", 1440, 900], ["en", 1440, 900], ["es", 390, 844], ["en", 320, 640]].map(async ([locale, width, height]) => {
    const name = `${locale} ${width}`, page = await browser.newPage({ viewport: { width, height } }), errors = [], [label, ...buttons] = words[locale];
    page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    await page.goto(`${base}/${locale}/descargar`, { waitUntil: "networkidle" });
    const box = page.getByRole("group", { name: label }), current = () => page.locator("li button[aria-current=step]").count(); await box.scrollIntoViewIfNeeded();
    const size = await box.evaluate((node) => node.offsetHeight), wrong = [], downloads = []; page.on("download", (item) => downloads.push(item.url()));
    await box.getByRole("button", { name: buttons[0] }).focus();
    for (const [index, button] of buttons.entries()) {
      const target = box.getByRole("button", { name: button, exact: true }); await target.waitFor({ timeout: 6000 }); await page.waitForTimeout(300);
      if (!await target.evaluate((node) => node === document.activeElement)) wrong.push(`foco: ${button}`);
      if (await current() !== (index === 5 - 1 ? 0 : 1)) wrong.push(`paso: ${button}`);
      if (Math.abs(await box.evaluate((node) => node.offsetHeight) - size) > 1 && width > 600) wrong.push(`salta: ${button}`);
      if (await page.evaluate(() => { document.body.style.overflowX = "visible"; return document.documentElement.scrollWidth > innerWidth; })) wrong.push(`desborda: ${button}`);
      if (locale === "es") await page.screenshot({ path: path.join(out, `instalar-${width}-${index}.png`) });
      if (index === 2) { await page.addScriptTag({ path: axe }); const { violations } = await page.evaluate(() => window.axe.run("main")); if (violations.length) wrong.push(violations.map((item) => `${item.id}: ${item.nodes[0].html}`).join()); }
      await page.keyboard.press("Enter");
    }
    await box.getByRole("button", { name: buttons[0] }).waitFor(); check(`se recorre con el teclado, ${name}`, !wrong.length, wrong.join(" | "));
    await page.locator("li button").nth(1).click(); check(`se salta a un paso, ${name}`, await box.getByRole("button", { name: buttons[1] }).waitFor({ timeout: 3000 }).then(() => true, () => false));
    const image = page.locator("main section img[srcset]").last(); await image.scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);
    check(`se ve la captura de la aplicación, ${name}`, await image.evaluate((node) => node.complete && node.naturalWidth >= node.clientWidth * 0.9));
    if (locale === "es") await page.screenshot({ path: path.join(out, `instalar-${width}-panel.png`) });
    check(`no descarga nada ni da errores, ${name}`, !downloads.length && !errors.length, [...downloads, ...errors].join(" | ")); await page.close();
  }));
} finally { await browser.close(); }
console.log(failed ? `${failed} fallos` : "Todo en PASS"); process.exit(failed ? 1 : 0);
