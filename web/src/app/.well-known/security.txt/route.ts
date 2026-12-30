import { site } from "@/config/site";

export const dynamic = "force-dynamic";
/** A quién avisar de un fallo de seguridad. Formato de securitytxt.org. */
export function GET() {
  const emails = [...new Set([site.owner.email, site.contact.es, site.contact.en].filter(Boolean))];
  const until = new Date(Date.now() + 180 * 86_400_000).toISOString();
  return new Response(`${emails.map((email) => `Contact: mailto:${email}`).join("\n")}\nExpires: ${until}\nPreferred-Languages: es, en\nCanonical: ${site.url}/.well-known/security.txt\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
