import "server-only";

/** Tope general por minuto y proceso, sin mirar la IP. El límite por persona corresponde al alojamiento. */
export function limiter(max: number) {
  let minute = 0, used = 0;
  return () => {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) { minute = now; used = 0; }
    return ++used <= max;
  };
}

/** Lee un cuerpo JSON pequeño. Null si no lo es. */
export async function readJson(request: Request, max = 2_000): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length")) > max * 4) return null;
  const raw = await request.text();
  if (raw.length > max) return null;
  try { const value = JSON.parse(raw); return value && typeof value === "object" && !Array.isArray(value) ? value : null; } catch { return null; }
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}
