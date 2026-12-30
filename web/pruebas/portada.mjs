/* Comprueba la portada: escenas en 3D, usos, pasos, dudas y montón. Con npm run dev o npm start en marcha: node pruebas/portada.mjs [url] */
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), tools = path.join(root, "tests/browser-test"), { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const shell = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1), axe = readFileSync(path.join(root, "web/node_modules/axe-core/axe.min.js"), "utf8");
const executablePath = path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe"), gpu = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"];
const base = process.argv[2] ?? "http://localhost:3000";
let failed = 0; const check = (name, ok, extra = "") => { console.log(ok ? "PASS" : "FALLO", name, ok ? "" : extra); if (!ok) failed++; };
const browser = await chromium.launch({ executablePath, args: gpu });
async function open(options = {}, from = browser, url = "/es") {
  const page = await (await from.newContext({ viewport: { width: 1440, height: 900 }, ...options })).newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(`${base}${url}`, { waitUntil: "load" }); await page.waitForTimeout(2600); return { page, errors };
}
const go = async (page, selector, part = 0) => { await page.evaluate(([s, f]) => { const box = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: box.top + scrollY + f * (box.height - innerHeight), behavior: "instant" }); }, [selector, part]); await page.waitForTimeout(700); };
const current = (page) => page.locator("[data-use][aria-pressed=true]").getAttribute("data-use", { timeout: 1000 }).catch(() => null), voice = (page) => page.locator("[data-voice]").last().getAttribute("data-voice");

async function desk() {
  const { page, errors } = await open();
  await page.click("[data-screen=phone]"); await page.waitForTimeout(700); check("la portada cambia al elegir", await voice(page) === "phone");
  await page.waitForTimeout(6000); check("ya no cambia sola después de tocar", await voice(page) === "phone");
  check("un solo título principal", await page.locator("h1").count() === 1);
  for (const [i, name] of ["study", "code", "play", "stream", "present"].entries()) { await go(page, "#usos", (i + 1) / 5); check(`bajar llega a ${name}`, await current(page) === name); }
  await page.click("[data-use=code]"); await page.waitForTimeout(1500); check("pulsar un uso baja hasta él", await current(page) === "code");
  await go(page, "#como"); await page.waitForTimeout(900); const row = await page.locator("#como canvas").boundingBox(); await page.mouse.click(720, row.y + row.height * 0.62); await page.waitForTimeout(400); check("pulsar un muñeco elige su paso", await page.getByText("Yo no instalo nada, ¿eh?").isVisible());
  await page.getByRole("button", { name: "Le das permiso" }).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400); check("los pasos van con teclado", await page.getByText("¡Me han dejado entrar!").isVisible());
  await go(page, "[data-ask='0']"); await page.getByRole("button", { name: "¿Escuchas lo que digo?" }).click(); await page.getByText("no usa el micrófono").waitFor({ timeout: 8000 }).catch(() => {}); check("una duda se abre y cierra la otra", await page.getByText("no usa el micrófono").isVisible() && !(await page.locator("#respuesta-0").isVisible()));
  await go(page, "main section:last-child"); await page.waitForTimeout(3000); await page.locator("[data-shake]").click(); await page.waitForTimeout(500); check("el montón se sacude", await page.getByText("¡Cuidado, que soy el pequeño!").isVisible());
  await page.evaluate(axe); const bad = await page.evaluate(() => axe.run(document).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 110)).join(" | ")}`))); check("accesibilidad", !bad.length, bad.join("\n"));
  check("sin errores", !errors.length, errors.join("\n").slice(0, 600)); await page.context().close();
}
async function drag() {
  const { page } = await open(); await page.click("[data-screen=pc]"); await page.waitForTimeout(2600);
  await page.mouse.move(958, 640); await page.mouse.down(); await page.mouse.move(990, 400, { steps: 8 }); await page.mouse.move(1035, 200, { steps: 8 }); await page.waitForTimeout(250); await page.mouse.up(); await page.waitForTimeout(700); check("arrastrar con ratón", await voice(page) !== "pc", await voice(page)); await page.context().close();
  const { page: phone } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const cdp = await phone.context().newCDPSession(phone); await phone.tap("[data-screen=pc]"); await phone.waitForTimeout(2600);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }); await touch("touchStart", 195, 600); for (let i = 1; i <= 12; i++) { await touch("touchMove", 195 + i * 11, 600 - i * 28); await phone.waitForTimeout(16); }
  await phone.waitForTimeout(250); await touch("touchEnd"); await phone.waitForTimeout(700); check("arrastrar con el dedo", await voice(phone) !== "pc" && await phone.evaluate(() => scrollY) === 0, `${await voice(phone)} ${await phone.evaluate(() => scrollY)}`);
  await touch("touchStart", 60, 700); for (let i = 1; i <= 12; i++) { await touch("touchMove", 60, 700 - i * 40); await phone.waitForTimeout(16); } await touch("touchEnd"); await phone.waitForTimeout(1500); const down = await phone.evaluate(() => [Math.round(scrollY), Math.round(document.querySelector("#como").getBoundingClientRect().top)]); check("fuera de la ventana, el dedo baja a la sección siguiente, entera", down[0] > 60 && down[1] === 0, down.join()); await phone.context().close();
}
/** Bajar sin parar: cada escena tiene que estar dibujada al llegar. */
async function rush() {
  const { page } = await open(); const empty = await page.evaluate(() => new Promise((done) => {
    document.documentElement.style.scrollBehavior = "auto"; const total = document.documentElement.scrollHeight - innerHeight, start = performance.now(), bad = new Set();
    const step = (now) => { scrollTo(0, total * Math.min(1, (now - start) / 9000)); for (const box of document.querySelectorAll("main section")) { const { top, bottom } = box.getBoundingClientRect(); if (top < innerHeight * 0.6 && bottom > innerHeight * 0.4) { const canvas = box.querySelector("canvas"); if (!canvas?.dataset.ready && !box.querySelector("[data-poster] svg")?.getBoundingClientRect().height) bad.add([...box.parentNode.children].indexOf(box) + 1); } } if (now - start < 9000) requestAnimationFrame(step); else done([...bad]); };
    requestAnimationFrame(step);
  })); check("bajando sin parar no llega ninguna escena vacía", !empty.length, empty.join(", ")); await page.context().close();
}
/** Dudas de una en una, botones sin escalar, enlaces en verde suave y los tres pasos enteros en pantalla. */
async function details() {
  const answers = (page) => page.evaluate(() => new Promise((done) => { let most = 0; const start = performance.now(), look = () => { most = Math.max(most, [...document.querySelectorAll("[id^=respuesta-]")].filter((box) => box.offsetHeight > 1 && getComputedStyle(box).visibility === "visible").length); if (performance.now() - start < 1500) requestAnimationFrame(look); else done(most); }; look(); }));
  const ask = (page, i) => page.locator(`[data-ask='${i}'] button`).click(), seen = (page, i, state = "visible") => page.locator(`#respuesta-${i}`).waitFor({ state, timeout: 8000 }).then(() => true, () => false);
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const { page } = await open({ reducedMotion }), name = reducedMotion === "reduce" ? "con movimiento reducido" : "con animación"; await go(page, "[data-ask='0']");
    const watch = answers(page); for (const i of [2, 5, 3]) { await ask(page, i); await page.waitForTimeout(60); } const most = await watch;
    check(`${name}, nunca dos respuestas a la vez`, most === 1 && await seen(page, 3), String(most)); await ask(page, 3); check(`${name}, la misma duda se cierra`, await seen(page, 3, "hidden")); await page.context().close();
  }
  const { page } = await open(), css = (at) => at.evaluate((node) => { const { color, opacity, transform, scale } = getComputedStyle(node); return { color, opacity, size: transform + scale }; });
  const link = page.locator("main a", { hasText: "Leer la privacidad" }); await link.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); const before = await css(link); await link.hover(); await page.waitForTimeout(400); const over = await css(link); await page.mouse.down(); await page.waitForTimeout(400); const held = await css(link); await page.mouse.move(5, 400); await page.mouse.up();
  check("los enlaces se ponen algo verdes y al pulsar bajan a 0,8", before.color !== over.color && over.opacity === "1" && held.opacity === "0.8", JSON.stringify({ before, over, held }));
  const button = page.locator("[data-ask='1'] button"); await button.hover(); await page.mouse.down(); await page.waitForTimeout(400); const pressed = await css(button); await page.mouse.up(); check("los botones no escalan", pressed.size === "nonenone" && pressed.opacity === "0.8", JSON.stringify(pressed)); await page.context().close();
  for (const [width, height] of [[1920, 1080], [1920, 945], [1366, 650], [1280, 600], [390, 844]]) {
    const { page } = await open({ viewport: { width, height } }), gap = await page.evaluate(() => { const at = (s) => document.querySelector(s).getBoundingClientRect(), box = at("#como h2").top ? document.querySelector("#como h2").closest(".overflow-hidden").getBoundingClientRect() : at("#como"); return { tall: box.height - innerHeight, top: at("#como h2").top - box.top, bottom: box.bottom - at("#como ol").bottom }; });
    check(`los tres pasos caben a ${width}×${height}`, gap.tall <= 1 && gap.top >= 80 && gap.bottom >= 30, JSON.stringify(gap)); await page.context().close();
  }
}
/** Lo que oye un lector de pantalla: los muñecos hablan solos y no deben interrumpir. */
async function reader() {
  const { page } = await open();
  await page.evaluate(() => {
    const live = "[aria-live=polite],[aria-live=assertive],[role=status],[role=alert]"; window.heard = []; window.said = new Set();
    new MutationObserver((list) => { for (const { target } of list) { const box = (target.nodeType === 1 ? target : target.parentElement)?.closest(live); if (box) window.heard.push(box.textContent.trim()); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(() => document.querySelectorAll("[data-bubble]").forEach((node) => window.said.add(node.textContent)), 100);
  });
  for (const use of ["#como", "#usos"]) for (const part of [0, 0.35, 0.7, 1]) await go(page, use, part);
  const { heard, said } = await page.evaluate(() => ({ heard: window.heard, said: window.said.size }));
  check("los muñecos hablan sin interrumpir al lector de pantalla", said > 2 && !heard.length, JSON.stringify({ said, heard })); await page.context().close();
  const { page: phone } = await open({ viewport: { width: 390, height: 844 } }), menu = phone.getByRole("button", { name: "Menú" }); await menu.focus(); await phone.keyboard.press("Enter"); await phone.waitForTimeout(400);
  const opened = await menu.getAttribute("aria-expanded"); await phone.keyboard.press("Tab"); const inside = await phone.evaluate(() => document.activeElement.textContent.trim()); await phone.keyboard.press("Escape"); await phone.waitForTimeout(400);
  const closed = await menu.evaluate((node) => node === document.activeElement && node.getAttribute("aria-expanded") === "false");
  check("Escape cierra el menú del móvil y devuelve el foco", opened === "true" && inside === "Cómo funciona" && closed, JSON.stringify({ opened, inside, closed })); await phone.context().close();
}
/** Cada gesto de la rueda para en una sección entera o en una parada de las que se quedan fijas. Nunca entre dos colores. */
async function wheel() {
  for (const [width, height] of [[1440, 900], [1920, 1080], [1366, 650]]) {
    const { page } = await open({ viewport: { width, height } }), full = () => page.evaluate(() => [...document.querySelectorAll("main section, footer")].filter((node) => { const { top, bottom } = node.getBoundingClientRect(); return bottom > 2 && top < innerHeight - 2; }).length), seen = [];
    // En un solo núcleo la primera compilación de shaders puede interrumpir el scroll suave.
    // Espera al destino real y falla si la rueda se salta una parada o no se mueve.
    const advance = async (delta) => {
      const target = await page.evaluate(direction => {
        const points = [...document.querySelectorAll(".snap-start")].filter(node => node.offsetHeight)
          .map(node => Math.round(node.getBoundingClientRect().top + scrollY)).sort((a, b) => a - b);
        if (direction > 0) return points.find(y => y > scrollY + 2);
        // Al subir a una sección algo más alta que la pantalla, para en su borde inferior, como Pager.tsx.
        const at = points.findLastIndex(y => y <= scrollY + 2); return Math.max(points[at - 1], points[at] - innerHeight);
      }, delta);
      await page.mouse.wheel(0, delta);
      await page.waitForFunction(y => Math.abs(scrollY - y) < 2, target, { timeout: 8000 });
      await page.waitForTimeout(200);
    };
    await page.mouse.move(width / 2, height / 2); let most = 0;
    for (let i = 0; i < 11; i++) { await advance(100); most = Math.max(most, await full()); seen.push(await page.evaluate(() => Math.round(scrollY))); }
    const end = await page.evaluate(() => Math.round(document.querySelector("main [data-portada] ~ section:last-of-type").getBoundingClientRect().top + scrollY)); check(`la rueda pasa de pantalla en pantalla a ${width}×${height}`, most === 1 && new Set(seen).size === 11 && Math.abs(end - seen.at(-1)) < 2, `${most} ${seen.join()} ${end}`);
    await page.mouse.wheel(0, 180); await page.waitForTimeout(900); const free = await page.evaluate(() => Math.round(scrollY)) - end; check(`de la última escena al pie se baja libre a ${width}×${height}`, free > 120 && free < 240, String(free));
    await page.mouse.wheel(0, -180); await page.waitForTimeout(900); await advance(-100); check(`y vuelve hacia arriba a ${width}×${height}`, await full() === 1 && await page.evaluate(() => scrollY) < end - 100);
    await go(page, "#como"); await page.keyboard.press("PageDown"); await page.waitForTimeout(900); check(`el teclado tampoco se queda a medias a ${width}×${height}`, await full() === 1); await page.context().close();
  }
  const { page } = await open(); for (const [i, line] of ["¿Quién me sujeta esta ventana?", "Yo no instalo nada, ¿eh?", "¡Me han dejado entrar!"].entries()) { await go(page, "#como", i / 2); check(`el scroll llega al paso ${i + 1}`, await page.getByText(line).isVisible()); }
  await page.goto(`${base}/es#como`); await page.waitForFunction(() => Math.abs(document.querySelector("#como").getBoundingClientRect().top) < 2, null, { timeout: 8000 }); check("el enlace a los pasos los deja enteros", Math.abs(await page.evaluate(() => document.querySelector("#como").getBoundingClientRect().top)) < 2); await page.context().close();
}
/** El final: la inercia no se salta la última escena, la barra del móvil no mueve la página y el dedo baja también sobre los muñecos. */
async function ending() {
  const last = (page) => page.evaluate(() => Math.round([...document.querySelectorAll("main section")].at(-1).getBoundingClientRect().top));
  const { page } = await open(); await go(page, "main section:nth-last-of-type(2)"); await page.mouse.move(700, 400);
  for (let size = 120; size > 1; size *= 0.955) { await page.mouse.wheel(0, Math.round(size)); await page.waitForTimeout(12); }
  await page.waitForTimeout(1200); check("la inercia para en la última escena", Math.abs(await last(page)) < 2, String(await last(page)));
  await page.mouse.wheel(0, 400); await page.waitForTimeout(900); const below = await last(page); await page.mouse.wheel(0, -600); await page.waitForTimeout(1300);
  check("al volver del pie se para en ella", below < -300 && Math.abs(await last(page)) < 2, `${below} ${await last(page)}`); await page.context().close();
  // Chromium no tiene barra que se esconda. Se fijan lvh y svh, como hace el móvil, y se cambia solo la ventana.
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }), phone = await context.newPage(), fix = (text) => text.replace(/100lvh/g, "744px").replace(/(?<![\w-])([\d.]+)svh/g, (_, n) => `${n * 6.64}px`);
  await phone.route(/\.css/, async (route) => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()).replace(/\{[^{}]*\}/g, fix) }); });
  await phone.goto(`${base}/es`); await phone.waitForTimeout(1500);
  await phone.evaluate(() => { for (const node of document.querySelectorAll("main section[style*=lvh], [data-parada]")) node.setAttribute("style", node.getAttribute("style").replace("100lvh", "744px").replace(/([\d.]+)svh/g, (_, n) => `${n * 6.64}px`)); });
  await go(phone, "main section:last-of-type"); const jumps = []; for (const height of [744, 664, 744, 664]) { await phone.setViewportSize({ width: 390, height }); await phone.waitForTimeout(400); jumps.push(await last(phone)); }
  check("la barra del móvil no mueve la última escena", jumps.every((top) => Math.abs(top) < 2), jumps.join());
  await phone.waitForTimeout(2500); const cdp = await context.newCDPSession(phone), touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }), downs = [];
  for (const x of [60, 130, 195, 260, 330]) { await go(phone, "main section:last-of-type"); await touch("touchStart", x, 560); for (let i = 1; i <= 12; i++) { await touch("touchMove", x, 560 - i * 20); await phone.waitForTimeout(8); } await touch("touchEnd"); await phone.waitForTimeout(700); downs.push(-await last(phone)); }
  check("el dedo baja al pie aunque empiece en un muñeco", downs.every((far) => far > 150), downs.join()); await context.close();
}
/** Cambio de página suave y barra de scroll flotante, sin borde de otro color. */
async function moves() {
  const { page, errors } = await open(); await page.evaluate(() => { window.cambios = 0; const start = document.startViewTransition.bind(document); document.startViewTransition = (...all) => { const turn = start(...all); turn.ready.then(() => { window.cambios += document.getAnimations().filter((item) => item.effect.pseudoElement?.startsWith("::view-transition-")).length; }, () => {}); return turn; }; });
  check("la barra no reserva sitio", await page.evaluate(() => document.documentElement.clientWidth === innerWidth) && await page.locator("[data-pulgar]").evaluate((node) => node.offsetHeight > 20));
  const thumb = await page.locator("[data-pulgar]").boundingBox(); await page.mouse.move(thumb.x + 7, thumb.y + 20); await page.mouse.down(); await page.mouse.move(thumb.x + 7, thumb.y + 320, { steps: 10 }); check("se arrastra", await page.evaluate(() => scrollY) > 1500); await page.mouse.up();
  await go(page, "[data-portada]"); await page.locator("header").getByRole("link", { name: "Ayuda", exact: true }).click(); await page.waitForURL("**/es/ayuda"); await page.waitForTimeout(700); check("cambiar de página se anima", await page.evaluate(() => window.cambios) >= 2, String(await page.evaluate(() => window.cambios)));
  await page.locator("header a[href='/es']").click(); await page.waitForURL("**/es"); await page.waitForTimeout(2500); check("y volver no falla", await page.evaluate(() => scrollY) === 0 && !errors.length, errors.join().slice(0, 400)); await page.context().close();
}
async function other() {
  const { page: calm } = await open({ reducedMotion: "reduce" }); await calm.waitForTimeout(4500); check("con movimiento reducido no cambia sola", await voice(calm) === "tv"); await calm.context().close();
  const flat = await chromium.launch({ executablePath, args: ["--disable-gpu", "--disable-3d-apis", "--disable-software-rasterizer"] }), { page: plain, errors } = await open({}, flat); check("sin 3D queda el texto y no falla", !(await plain.locator("canvas").count()) && await plain.getByText("Dame algo mejor").isVisible() && !errors.length, errors.join("\n").slice(0, 400)); await flat.close();
  for (const [width, height] of [[1920, 1080], [1280, 600], [1024, 768], [844, 390], [820, 1180], [320, 640]]) {
    const { page } = await open({ viewport: { width, height } }, browser, "/en"); const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const cut = await page.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(), a = box("main section a"), b = box("[data-screen=pc]").top; return a.bottom > b && a.right > box("[data-screen=pc]").left; }); check(`${width}×${height} sin desborde ni choque`, wide <= 0 && !cut, `${wide} ${cut}`); await page.context().close();
  }
}
try {
  for (const test of [desk, wheel, ending, drag, rush, moves, other, details, reader].filter((item) => !process.argv[3] || process.argv[3].split(",").includes(item.name))) await test();
} finally {
  await browser.close();
}
console.log(failed ? `${failed} fallos` : "Todo en PASS"); process.exit(failed ? 1 : 0);
