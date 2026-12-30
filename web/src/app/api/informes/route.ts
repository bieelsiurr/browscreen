import { features } from "@/config/features";
import { limiter, readJson, sameOrigin } from "@/server/limit";
import { saveReport } from "@/server/reports";

const allowed = limiter(30);
const clean = (value: unknown, max: number) => (typeof value === "string" && value.length <= max ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim() : null);

/** Recibe un problema enviado desde la aplicación. No lee ni guarda la IP. */
export async function POST(request: Request) {
  const done = (status = 204) => new Response(null, { status });
  if (!features.accounts) return done(404);
  // La aplicación no manda origen. Con uno ajeno, la petición sale de otra página.
  if (request.headers.has("origin") && !sameOrigin(request)) return done(403);
  if (!allowed()) return done(429);
  const body = (await readJson(request, 60_000)) ?? {};
  const id = clean(body.id, 36), message = clean(body.text, 4_000), email = clean(body.mail ?? "", 254), details = clean(body.details ?? "", 16_000), version = clean(body.version, 20);
  if (!id || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || !message || email === null || details === null || !version || !/^[\d.]+$/.test(version)) return done(400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return done(400);
  return done((await saveReport({ id, message, email: email.toLowerCase() || null, details, version, locale: body.lang === "en" ? "en" : "es" })) ? 204 : 429);
}
