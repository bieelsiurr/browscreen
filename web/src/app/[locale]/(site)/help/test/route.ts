import { isLocale } from "@/i18n/config";
import { href } from "@/i18n/languagePath";

// HTML independiente de React para que también se pueda abrir en los navegadores antiguos del receptor.
export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  const es = locale === "es";
  const title = es ? "¿Sirve esta pantalla?" : "Will this screen work?";
  const html = `<!doctype html><html lang="${locale}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title} · Browscreen</title>
<style>body{background:#1f0d5e;color:white;font:125%/1.5 system-ui,sans-serif;max-width:34em;margin:8vh auto;padding:1em}a,strong{color:#00fc96}a:focus{outline:3px solid white}</style>
<main><strong>browscreen</strong><h1>${title}</h1>
<noscript>${es ? "Activa JavaScript para hacer la prueba." : "Enable JavaScript to run the test."}</noscript>
<p id="result" role="status"></p>
<p>${es ? "Solo hemos mirado el navegador. Para ver tu PC aquí, pulsa Compartir en Browscreen y abre en esta pantalla la dirección que te enseña." : "We only checked the browser. To see your PC here, press Share in Browscreen and open the address it shows on this screen."}</p>
<a href="${href(locale, "/help#no-abre")}">${es ? "Ayuda de conexión" : "Connection help"}</a></main>
<script>
var ok = typeof window.RTCPeerConnection === "function" && typeof window.RTCSessionDescription === "function" && !!window.fetch && "srcObject" in document.createElement("video");
document.getElementById("result").textContent = ok
  ? "${es ? "Sí. Esta pantalla debería funcionar con Browscreen." : "Yes. This screen should work with Browscreen."}"
  : "${es ? "No. A este navegador le falta algo. Actualízalo o prueba con otra pantalla." : "No. This browser is missing something. Update it or try another screen."}";
</script></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
