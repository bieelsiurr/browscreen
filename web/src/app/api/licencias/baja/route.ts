import { features } from "@/config/features";
import { release } from "@/server/licenses";
import { limiter, readJson } from "@/server/limit";

const allowed = limiter(600);
/** Quita la licencia del equipo que lo pide. */
export async function POST(request: Request) {
  if (!features.licenses) return new Response(null, { status: 404 });
  if (!allowed()) return new Response(null, { status: 429 });
  const secret = (await readJson(request))?.secret;
  if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return new Response(null, { status: 400 });
  await release(secret);
  return new Response(null, { status: 204 });
}
