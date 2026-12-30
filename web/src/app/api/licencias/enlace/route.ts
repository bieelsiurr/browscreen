import { features } from "@/config/features";
import { saveLink } from "@/server/licenses/links";
import { limiter, readJson } from "@/server/limit";

const allowed = limiter(600);
/** Elige, quita o pone al día el enlace personalizado del equipo que lo pide. */
export async function POST(request: Request) {
  if (!features.licenses) return new Response(null, { status: 404 });
  if (!allowed()) return new Response(null, { status: 429 });
  const { secret, name, address } = (await readJson(request)) ?? {};
  if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(secret) || (name !== undefined && typeof name !== "string") || typeof address !== "string") return new Response(null, { status: 400 });
  return Response.json(await saveLink(secret, name, address), { headers: { "Cache-Control": "no-store" } });
}
