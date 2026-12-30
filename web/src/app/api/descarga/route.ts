import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { features } from "@/config/features";
import { site } from "@/config/site";
import { localInstaller } from "@/server/release";
import { isBot } from "@/server/stats/agent";
import { recordDownload } from "@/server/stats/record";

/** Abierta para todos en cuanto hay instalador, con RELEASE_URL. Un fallo al contar no impide descargar. */
export async function GET(request: Request) {
  const { url, version } = site.release, file = localInstaller();
  if (!url && !file) return new Response(null, { status: 404 });
  if (features.data && !isBot(request.headers.get("user-agent"))) {
    await recordDownload(version).catch((error) => console.error("Descarga sin contar:", error));
  }
  if (url) return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  return new Response(Readable.toWeb(createReadStream(file!)) as ReadableStream, { headers: { "Content-Type": "application/octet-stream", "Content-Length": String(statSync(file!).size), "Content-Disposition": `attachment; filename="${path.basename(file!)}"`, "Cache-Control": "no-store" } });
}
/** Quien solo consulta la cabecera no está descargando. */
export const HEAD = () => new Response(null, { status: site.release.url ? 200 : 404 });
