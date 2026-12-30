/* Calcula los reflejos de los muñecos y los guarda en src/features/toys/reflejos.ts. Hacerlo en cada visita paraba la página.
   Uso, desde web: node scripts/reflejos.mjs. Solo hace falta si Three cambia su formato PMREM o se quiere otra luz. */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const web = path.resolve(import.meta.dirname, ".."), tools = path.join(web, "../tests/browser-test"), SIZE = 64;
const { chromium } = createRequire(path.join(tools, "x.js"))("playwright");
const shell = readdirSync(path.join(tools, "engines")).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1);
const page0 = `<script type="importmap">{"imports":{"three":"/build/three.module.js","three/addons/":"/examples/jsm/"}}</script>`;
const server = createServer((request, response) => {
  if (request.url === "/") return response.setHeader("content-type", "text/html").end(page0);
  try { response.setHeader("content-type", "text/javascript").end(readFileSync(path.join(web, "node_modules/three", path.normalize(request.url)))); } catch { response.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((ready) => server.once("listening", ready));
const browser = await chromium.launch({ executablePath: path.join(tools, "engines", shell, "chrome-headless-shell-win64/chrome-headless-shell.exe"), args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/`);
  // Se calcula a 256, el mínimo de Three, y se filtra de nuevo cada nivel de 64: la rugosidad de cada uno depende de cuántos hay.
  const found = await page.evaluate(async (size) => {
    const THREE = await import("three"), { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    const gl3 = new THREE.WebGLRenderer(), gl = gl3.getContext(), maker = new THREE.PMREMGenerator(gl3); gl.getExtension("EXT_color_buffer_float");
    const full = maker.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 256 }), max = full.texture.mipmaps.length - 1, small = Math.log2(size) - 3;
    const read = (level) => { const side = 256 >> level, faces = [], frame = gl.createFramebuffer(), texture = gl3.properties.get(full.texture).__webglTexture; gl.bindFramebuffer(gl.FRAMEBUFFER, frame); for (let face = 0; face < 6; face++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, texture, level); const data = new Float32Array(side * side * 4); gl.readPixels(0, 0, side, side, gl.RGBA, gl.FLOAT, data); faces.push(data); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return faces; };
    const levels = Array.from({ length: max + 1 }, (_, level) => read(level)), rough = (lod, last) => THREE.PMREMGenerator.lodToRoughness(lod, last);
    let tint = 0; const out = [];
    for (let lod = 0; lod <= small; lod++) {
      // Nivel del original con esa misma rugosidad, mezclando los dos vecinos.
      const want = rough(lod, small), exact = max * (1 - (1 - want) ** 2), low = Math.floor(exact), mix = exact - low, side = size >> lod;
      const at = (level, face, x, y) => { const w = 256 >> level, k = w / side, data = levels[level][face]; if (k >= 1) { let sum = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = ((y * k + j) * w + x * k + i) * 4; tint = Math.max(tint, Math.abs(data[p] - data[p + 2]) / (data[p] + 1e-6)); sum += data[p]; } return sum / k / k; } const u = Math.min(w - 1, Math.max(0, (x + 0.5) * k - 0.5)), v = Math.min(w - 1, Math.max(0, (y + 0.5) * k - 0.5)), i = Math.floor(u), j = Math.floor(v), i2 = Math.min(w - 1, i + 1), j2 = Math.min(w - 1, j + 1), a = u - i, b = v - j; return (data[(j * w + i) * 4] * (1 - a) + data[(j * w + i2) * 4] * a) * (1 - b) + (data[(j2 * w + i) * 4] * (1 - a) + data[(j2 * w + i2) * 4] * a) * b; };
      // Three voltea en X las texturas que no salen de la gráfica: se cambian las caras X y se refleja cada fila.
      for (const face of [1, 0, 2, 3, 4, 5]) for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const value = at(low, face, side - 1 - x, y); out.push(mix ? value * (1 - mix) + at(low + 1, face, side - 1 - x, y) * mix : value); }
    }
    return { out, tint };
  }, SIZE);
  if (found.tint > 0.01) throw new Error(`La luz ya no es gris (${found.tint}): hay que guardar tres colores.`);
  const logs = found.out.map((value) => Math.log2(Math.max(value, 2 ** -10))), low = Math.min(...logs), high = Math.max(...logs);
  // 12 bits en escala logarítmica, en dos planos de diferencias entre vecinos, que se comprimen mejor.
  const steps = logs.map((value) => Math.round(((value - low) / (high - low)) * 4095)), bytes = Buffer.alloc(steps.length * 2); let last = 0;
  steps.forEach((step, i) => { const jump = (step - last) & 4095; last = step; bytes[i] = jump & 255; bytes[steps.length + i] = jump >> 8; });
  const text = bytes.toString("base64");
  writeFileSync(path.join(web, "src/features/toys/reflejos.ts"), `/* Generado por scripts/reflejos.mjs. No editar a mano. */\nexport const side = ${SIZE}, low = ${low.toFixed(5)}, high = ${high.toFixed(5)};\nexport const data = "${text}";\n`);
  console.log("valores", steps.length, "rango", low.toFixed(2), high.toFixed(2), "KB comprimido", Math.round(gzipSync(text).length / 1024), "tinte", found.tint);
} finally { await browser.close(); server.close(); }
