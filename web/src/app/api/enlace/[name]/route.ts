import { features } from "@/config/features";
import { preferredLocale } from "@/i18n/config";
import { openLink } from "@/server/licenses/links";
import { limiter } from "@/server/limit";

const allowed = limiter(1200);
/** browscreen.app/nombre llega aquí desde proxy.ts. Lleva a la dirección local del PC o, si no existe, a la página de siempre. */
export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  if (!allowed()) return new Response(null, { status: 429 });
  const { name } = await params, address = features.licenses ? await openLink(name) : null;
  const to = address ? `http://${address}/` : `/${preferredLocale(request.headers.get("accept-language"))}/${encodeURIComponent(name)}`;
  return new Response(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store", Vary: "Accept-Language", "Referrer-Policy": "no-referrer" } });
}
