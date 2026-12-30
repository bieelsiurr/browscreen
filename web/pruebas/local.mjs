/* Compila la web en su propia carpeta, la sirve en el 3114 sin datos ni cuentas y pasa las pruebas. No toca npm run dev.
   Uso, desde web: node pruebas/local.mjs build ayuda "movil+portada:wheel+web:layouts" light
   Las unidas con + van a la vez y los grupos, uno detrás de otro. Tras los dos puntos, las partes de esa prueba. Los registros quedan en ../tests/salida.
   light mide la portada con Lighthouse y va siempre sola. Otra página: RUTA=/es/help. */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const web = path.resolve(import.meta.dirname, ".."), work = path.join(web, "../tests/salida"), port = 3114, base = `http://localhost:${port}`, next = "node_modules/next/dist/bin/next";
const env = { ...process.env, NODE_ENV: "production", NEXT_DIST_DIR: ".next-pruebas/publica", NEXT_PUBLIC_SITE_URL: base, ...Object.fromEntries(["SITE_PUBLISHED", "DATABASE_URL", "AUTH_SECRET", "SMTP_URL", "STRIPE_SECRET_KEY", "LICENSE_PRIVATE_KEY", "RELEASE_URL"].map((key) => [key, ""])) };
let failed = 0;
mkdirSync(work, { recursive: true });
const run = (name, command, args, more = {}) => new Promise((resolve) => {
  const log = openSync(path.join(work, `${name}-web.log`), "w"), child = spawn(command, args, { cwd: web, env: { ...env, ...more }, stdio: ["ignore", log, log], windowsHide: true, shell: command === "npx" });
  child.on("exit", (code) => { closeSync(log); if (code) failed++; console.log(code ? "FALLO" : "PASS", name); resolve(code); });
});
async function light() {
  const engines = path.join(web, "../tests/browser-test/engines"), shell = readdirSync(engines).filter((name) => name.startsWith("chromium_headless_shell")).sort().at(-1), out = path.join(work, "light-web.json");
  const code = await run("light", "npx", ["--yes", "lighthouse@12", base + (process.env.RUTA ?? "/es"), "--only-categories=performance,accessibility", "--output=json", `--output-path="${out}"`, "--quiet", '--chrome-flags="--headless --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist"'], { CHROME_PATH: path.join(engines, shell, "chrome-headless-shell-win64/chrome-headless-shell.exe") });
  if (code) return;
  const { categories, audits } = JSON.parse(readFileSync(out, "utf8"));
  console.log(`Nota ${Math.round(categories.performance.score * 100)}, accesibilidad ${categories.accessibility.score * 100}, bloqueo ${Math.round(audits["total-blocking-time"].numericValue)} ms, contenido visible ${Math.round(audits["largest-contentful-paint"].numericValue)} ms`);
}

const asked = process.argv.slice(2);
if (asked.includes("build") && await run("build", process.execPath, [next, "build"])) process.exit(1);
const server = spawn(process.execPath, [next, "start", "-H", "localhost", "-p", String(port)], { cwd: web, env, stdio: "ignore", windowsHide: true });
try {
  for (let i = 0; ; i++) {
    if (server.exitCode !== null || i > 80) throw new Error("El servidor no arranca. ¿Falta build o está ocupado el 3114?");
    try { if ((await fetch(`${base}/es`)).ok) break; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  for (const group of asked.filter((name) => name !== "build")) await Promise.all(group.split("+").map((name) => {
    if (name === "light") return light();
    const [file, parts] = name.split(":"); return run(name.replace(/[:,]/g, "-"), process.execPath, [`pruebas/${file}.mjs`, base, ...(parts ? [parts] : [])]);
  }));
} finally { if (server.exitCode === null) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { windowsHide: true }); }
process.exitCode = failed ? 1 : 0;
