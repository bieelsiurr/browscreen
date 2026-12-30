import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const tools = fileURLToPath(new URL("../../tests/browser-test/", import.meta.url));
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const shell = readdirSync(path.join(tools, "engines")).filter(name => name.startsWith("chromium_headless_shell")).sort().at(-1);
const executablePath = path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe");
const base = process.argv[2] ?? "http://localhost:3000";
const modes = [
  ["sin WebGL", false, ["--disable-3d-apis"]],
  ["dibujo por software", false, ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]],
  ["con gráfica", true, ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]],
];
const lose = el => new Promise(done => { el.addEventListener("webglcontextlost", () => done()); el.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(); });
for (const [mode, gpu, args] of modes) {
  const browser = await chromium.launch({ executablePath, args });
  try {
    for (const [locale, width, height] of [["es", 390, 844], ["en", 320, 568]]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", msg => { if (msg.type() === "error") console.error(msg.text()); });
      // Con gráfica, el dibujo no puede asomar en ningún momento.
      await page.addInitScript(() => { window.flat = 0; const look = () => { if (document.querySelector("[data-poster]")) window.flat++; requestAnimationFrame(look); }; look(); });
      await page.goto(base + "/" + locale, {timeout: 60000});
      const intro = page.locator("section").filter({has: page.locator("[data-screen]")}).first();
      await intro.locator('[data-screen="phone"]').click();
      await intro.locator('[data-screen="phone"][aria-pressed="true"]').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (!gpu) {
        await intro.locator('[data-poster="phone"]').waitFor();
        assert.equal(await page.locator("[data-poster] svg").count(), 5);
        assert.equal(await page.locator("canvas").count(), 0);
        await page.locator('[data-use="code"]').click();
        await page.locator('#usos [data-poster="tv"]').waitFor();
        const q = page.locator('button[aria-controls^="respuesta-"]').nth(1);
        await q.click();
        assert.equal(await q.getAttribute("aria-expanded"), "true");
      } else {
        const canvas = intro.locator("canvas[data-ready]");
        await canvas.waitFor({timeout:15000}).catch(async error => {
          console.error(locale, "lienzos", await intro.locator("canvas").count(), errors);
          throw error;
        });
        // La siguiente se prepara sola, antes de bajar.
        await page.locator("#como canvas[data-ready]").waitFor();
        await page.locator("#usos").scrollIntoViewIfNeeded();
        await page.locator("#usos canvas[data-ready]").waitFor();
        await intro.locator("canvas").waitFor({state:"detached"});
        await page.evaluate(() => scrollTo({top:0,behavior:"instant"}));
        await canvas.waitFor();
        await canvas.evaluate(lose);
        // Si el móvil quita la gráfica, la escena vuelve sola. Si se repite seguido, queda el dibujo.
        await canvas.waitFor();
        assert.equal(await page.evaluate(() => window.flat), 0);
        for (let i = 0; i < 2; i++) { await canvas.waitFor(); await canvas.evaluate(lose); }
        await intro.locator("[data-poster]").waitFor();
      }
      assert.deepEqual(errors, []);
      console.log("PASS", locale, width, mode, gpu ? "3D, retorno y pérdida de contexto" : "ilustraciones");
      await page.close();
    }
  } finally { await browser.close(); }
}
