import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import path from "node:path";
import { routes } from "../src/i18n/languagePath.ts";
import { guideIds, guides, helpTopic } from "../src/content/guides.ts";

const base = process.argv[2] ?? "http://localhost:3000";
const tools = path.resolve(import.meta.dirname, "../../tests/browser-test");
const { firefox } = createRequire(path.join(tools, "x.js"))("playwright");
const engine = readdirSync(path.join(tools, "engines")).find(name => name.startsWith("firefox-"));
const browser = await firefox.launch({ executablePath: path.join(tools, "engines", engine, "firefox/firefox.exe") });
try {
  for (const locale of ["es", "en"]) {
    const home = base + "/" + locale;
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(home + "/help", { waitUntil: "networkidle" });
    const button = page.locator("button[aria-controls=mobile-nav]");
    await button.focus();
    await page.keyboard.press("Enter");
    await page.locator("#mobile-nav").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await button.getAttribute("aria-expanded"), "false");
    assert.equal(await page.locator("#help-index").isVisible(), false);
    await page.locator("button[aria-controls=help-index]").click();
    assert.equal(await page.locator("#help-index a").count(), 13);
    const problems = page.locator("main [data-cuenta=ayuda-solucion]");
    assert.equal(await problems.count(), 6);
    assert.equal(await problems.last().getAttribute("href"), "/" + locale + routes.monitor[locale]);
    for (const href of await problems.evaluateAll(list => list.map(link => link.getAttribute("href")))) {
      const [url, id] = href.split("#");
      const answer = await fetch(base + url);
      assert.ok(answer.ok);
      if (id) assert.ok((await answer.text()).includes('id="' + id + '"'));
    }
    for (const id of guideIds) {
      const url = "/" + locale + routes[id][locale];
      assert.equal(await page.locator('#' + helpTopic[id] + ' a[href="' + url + '"]').count(), 1);
      const html = await (await fetch(base + url)).text();
      assert.equal((html.match(/role="img"/g) ?? []).length >= 3, true);
      assert.ok(html.includes((locale === "es" ? "/ayuda#" : "/help#") + helpTopic[id]));
      const image = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]);
      assert.equal(image.pathname, "/social/" + locale + "/" + id + ".png");
      const data = Buffer.from(await (await fetch(base + image.pathname)).arrayBuffer());
      assert.equal(data.toString("ascii", 1, 4), "PNG");
      assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1200, 630]);
      assert.ok(guides[id][locale].search.length + " · Browscreen".length <= 60);
    }
    await page.goto(home + "/help/test");
    assert.match(await page.locator("#result").innerText(), /^(Sí|Yes)\./);
    await page.addInitScript(() => { window.RTCPeerConnection = undefined; });
    await page.reload();
    assert.match(await page.locator("#result").innerText(), /^No\./);
    await page.goto(home, { waitUntil: "networkidle" });
    await page.locator("[data-screen=phone]").click();
    await page.locator("[data-voice=phone]").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS Firefox", locale, "menú, índice, problemas, guías, tarjetas, receptor y portada");
    await page.close();
  }
} finally { await browser.close(); }
