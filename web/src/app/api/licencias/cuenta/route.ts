import { features } from "@/config/features";
import { appAccount } from "@/server/licenses/account";
import { limiter, readJson } from "@/server/limit";

const allowed = limiter(600);
const optional = (value: unknown, max: number): value is string | undefined => value === undefined || (typeof value === "string" && value.length <= max);
/** Datos de la cuenta para la aplicación, y los dos cambios que se hacen desde ella. */
export async function POST(request: Request) {
  if (!features.licenses) return new Response(null, { status: 404 });
  if (!allowed()) return new Response(null, { status: 429 });
  const { secret, name, remove } = (await readJson(request)) ?? {};
  if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(secret) || !optional(name, 80) || !optional(remove, 64)) return new Response(null, { status: 400 });
  return Response.json(await appAccount(secret, { name, remove }), { headers: { "Cache-Control": "no-store" } });
}
