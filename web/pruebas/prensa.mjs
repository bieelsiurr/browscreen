// Solo páginas públicas locales en contextos nuevos, sin perfiles de usuario.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { copyFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { routes } from "../src/i18n/languagePath.ts";

const base = new URL(process.argv[2] ?? "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
const kit = path.resolve(import.meta.dirname, "../marketing/prensa");
const tools = path.resolve(import.meta.dirname, "../../tests/browser-test");
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const engine = readdirSync(path.join(tools, "engines")).filter(name => name.startsWith("chromium_headless_shell")).sort().at(-1);
const browser = await chromium.launch({
  executablePath: path.join(tools, "engines", engine, "chrome-headless-shell-win64/chrome-headless-shell.exe"),
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  for (const locale of ["es", "en"]) {
    for (const [label, route] of [["home", ""], ["tv", routes.tv[locale]]]) {
      const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, locale });
      await page.goto(base.origin + "/" + locale + route);
      await page.locator("main canvas[data-ready]").first().waitFor();
      if (!route) await page.locator("[data-screen=tv]").click();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: path.join(kit, locale + "-" + label + ".png") });
      await page.close();
    }
  }
  for (const file of ["marca.svg", "icono-512.png"]) copyFileSync(path.resolve(import.meta.dirname, "../public/brand", file), path.join(kit, file));
  console.log("PASS prensa ES/EN");
} finally { await browser.close(); }
