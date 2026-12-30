import { features } from "@/config/features";
import { limiter, readJson, sameOrigin } from "@/server/limit";
import { isBot } from "@/server/stats/agent";
import { recordEvents } from "@/server/stats/record";

const allowed = limiter(1200), MAX_EVENTS = 25;

/** Recibe lo que pasa en la web pública, en grupos. No lee ni guarda la IP y no usa cookies. El país lo calcula el alojamiento y solo se suma. */
export async function POST(request: Request) {
  const done = (status = 204) => new Response(null, { status });
  if (!features.data) return done(404);
  if (!sameOrigin(request)) return done(403);
  const agent = request.headers.get("user-agent") ?? "";
  if (isBot(agent)) return done();
  // Tope general por minuto. Lo demás corresponde al alojamiento, que sí ve la IP.
  if (!allowed()) return done(429);

  const events = (await readJson(request, 6_000))?.events;
  if (!Array.isArray(events) || !events.length || events.length > MAX_EVENTS) return done(400);
  const country = request.headers.get("x-vercel-ip-country") ?? "";
  const known = await recordEvents(events, { agent, country: /^[A-Z]{2}$/.test(country) ? country : null, ownHost: (request.headers.get("host") ?? "").split(":")[0].replace(/^www\./, "") });
  return done(known ? 204 : 400);
}
