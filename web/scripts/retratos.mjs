/* Retrata a los cuatro muñecos con fondo transparente, para las imágenes que se ven al compartir un enlace.
   Con la web abierta en local: node scripts/retratos.mjs */
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const web = path.resolve(import.meta.dirname, ".."), tools = path.join(web, "../tests/browser-test"), { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const engine = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
const browser = await chromium.launch({ executablePath: path.join(tools, "engines", engine, "chrome-headless-shell-win64/chrome-headless-shell.exe"), args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const [kind, page] of [["pc", "/legal"], ["tv", "/tele-como-segundo-monitor"], ["tablet", "/cambios"], ["phone", "/help"]]) {
    const tab = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await tab.goto(`${process.argv[2] ?? "http://localhost:3000"}/es${page}`);
    const canvas = tab.locator("main canvas").first(); await canvas.waitFor();
    // Solo queda el lienzo, en grande y sin nada detrás.
    await tab.evaluate(() => {
      const stage = document.querySelector("main canvas").closest(".relative.h-\\[21rem\\]"); stage.dataset.retrato = "";
      const style = document.createElement("style"); style.textContent = "*{background:none!important;visibility:hidden!important}[data-retrato]{position:fixed!important;inset:50px!important;width:1100px!important;height:800px!important;z-index:99}[data-retrato] canvas{visibility:visible!important}"; document.head.append(style);
      for (let node = stage.parentElement; node; node = node.parentElement) { node.style.overflow = "visible"; node.style.transform = "none"; }
    });
    await tab.locator("canvas[data-ready]").first().waitFor(); await tab.mouse.move(420, 480); await tab.waitForTimeout(1800);
    const shot = await tab.screenshot({ omitBackground: true });
    const info = await sharp(shot).trim({ threshold: 8 }).png({ palette: true, quality: 90 }).toFile(path.join(web, `src/app/social/piezas/${kind}.png`));
    console.log(kind, info.width, info.height, `${Math.round(info.size / 1024)} KB`); await tab.close();
  }
} finally { await browser.close(); }
