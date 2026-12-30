import { features } from "@/config/features";
import { openRequest } from "@/server/licenses";
import { limiter, readJson } from "@/server/limit";

const allowed = limiter(60);
/** La llama la aplicación. El secreto nunca vuelve en la respuesta. */
export async function POST(request: Request) {
  if (!features.licenses) return new Response(null, { status: 404 });
  if (!allowed()) return new Response(null, { status: 429 });
  const body = await readJson(request), { secret, device } = body ?? {};
  const name = typeof body?.name === "string" ? body.name.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 40) : "";
  if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(secret) || typeof device !== "string" || !/^[0-9a-f-]{36}$/.test(device)) return new Response(null, { status: 400 });
  return Response.json(await openRequest(secret, device, name || "PC"), { headers: { "Cache-Control": "no-store" } });
}
