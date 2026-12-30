/** Capturas de la aplicación para prensa. Es la interfaz real con datos inventados: ni pantallas, ni red, ni PIN del usuario. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../.."), app = path.join(root, "windows/app"), kit = path.join(root, "web/marketing/prensa"), tools = path.join(root, "tests/browser-test");
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(tools, "engines");
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright"), load = createRequire(path.join(app, "x.js")), { launch } = load("./server");

// 192.0.2.x está reservado para ejemplos: no es la dirección de nadie.
const url = "http://192.0.2.10:7123", qr = load("./qrcode")(0, "M"); qr.addData(url); qr.make();
const labels = { es: "Monitor", en: "Monitor" }, wifi = { es: "Wifi", en: "Wi-Fi" };
const browser = await chromium.launch();
try {
  for (const locale of ["es", "en"]) {
    const state = {
      nets: [{ ip: "192.0.2.10", name: wifi[locale] }], ip: "192.0.2.10", port: 7123, url, pin: "482915", enabled: false, expires: 290, active: "", chosen: "2", mode: "both", updateEnabled: false, available: "", qr: qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true }),
      devices: [{ id: "1", label: labels[locale], primary: true, virtual: false, x: 0, y: 0, width: 2560, height: 1440 }, { id: "2", label: "Browscreen", virtual: true, x: 2560, y: 0, width: 1920, height: 1080 }],
      license: { ready: true, rights: [], link: "", code: "", plan: "", host: "" },
    };
    const page = await browser.newPage({ viewport: { width: 1280, height: 780 }, deviceScaleFactor: 2, reducedMotion: "reduce", bypassCSP: true }), errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => { const { pathname } = new URL(route.request().url()); if (pathname === "/api/start") Object.assign(state, { enabled: true, active: "2" }); return pathname === "/" ? route.fulfill({ path: path.join(app, "pc.html"), contentType: "text/html; charset=utf-8" }) : route.fulfill({ body: pathname === "/api/info" ? JSON.stringify(state) : "" }); });
    await page.addInitScript((lang) => { localStorage.lang = lang; localStorage.welcomeV2 = "done";
      // Vídeo y sonido inventados en lugar de la pantalla: así el panel llega solo a su estado de verdad.
      navigator.mediaDevices.getDisplayMedia = async () => { const canvas = document.createElement("canvas"); canvas.width = 1920; canvas.height = 1080; canvas.getContext("2d").fillRect(0, 0, 1920, 1080); const stream = canvas.captureStream(5); stream.addTrack(new AudioContext().createMediaStreamDestination().stream.getAudioTracks()[0]); return stream; };
    }, locale);
    await page.goto("https://panel.invalid/"); await page.locator(".tile").nth(1).waitFor(); await page.click("#go"); await page.locator("#pin b").nth(5).waitFor(); await page.locator("#stop").waitFor(); await page.mouse.move(640, 60); await page.waitForTimeout(1500);
    assert.deepEqual(errors, []); await page.screenshot({ path: path.join(kit, `${locale}-app.png`) }); await page.close();

    const hub = await launch("127.0.0.1", { port: 0, lang: () => locale }); hub.start();
    try {
      const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale }); await tv.goto(hub.url); await tv.locator("#pad button").first().waitFor(); await tv.waitForTimeout(800);
      assert.equal((await tv.locator("body").innerText()).includes("127.0.0.1"), false); await tv.screenshot({ path: path.join(kit, `${locale}-receptor.png`) }); await tv.close();
    } finally { hub.close(); }
  }
  console.log("PASS capturas de la aplicación ES/EN");
} finally { await browser.close(); }
