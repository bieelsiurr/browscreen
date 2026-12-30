import { features } from "@/config/features";
import { getAuth } from "@/server/auth";

/** Lo único que la web usa desde fuera. El resto de la librería, como cambiar el nombre sin tope o leer las claves de las sesiones, no responde. */
const open: Record<string, "GET" | "POST"> = {
  "/sign-in/magic-link": "POST", "/magic-link/verify": "GET", "/two-factor/verify-totp": "POST", "/two-factor/verify-backup-code": "POST",
};
const MAX = 2_000;

async function handler(request: Request) {
  const path = new URL(request.url).pathname.slice("/api/auth".length);
  if (!features.accounts || !Object.hasOwn(open, path) || open[path] !== request.method) return new Response(null, { status: 404 });
  if (request.method === "GET") return (await getAuth()).handler(request);
  const body = await request.text();
  if (body.length > MAX) return new Response(null, { status: 413 });
  return (await getAuth()).handler(new Request(request.url, { method: "POST", headers: request.headers, body }));
}
export { handler as GET, handler as POST };
