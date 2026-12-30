import { features } from "@/config/features";
import { checkLicense } from "@/server/licenses";
import { limiter, readJson } from "@/server/limit";

const allowed = limiter(600);
/** Dice a la aplicación si su licencia sigue en vigor. */
export async function POST(request: Request) {
  if (!features.licenses) return new Response(null, { status: 404 });
  if (!allowed()) return new Response(null, { status: 429 });
  const secret = (await readJson(request))?.secret;
  if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return new Response(null, { status: 400 });
  return Response.json(await checkLicense(secret), { headers: { "Cache-Control": "no-store" } });
}
