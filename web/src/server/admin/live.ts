import "server-only";
import { features } from "@/config/features";
import { site } from "@/config/site";

let last: { at: number; live: boolean } | null = null;
/** Si browscreen.app está abierta e indexable. En este equipo no están las variables de Vercel, así que se mira la web de verdad. */
export async function isLive() {
  if (site.published || !features.local) return site.published;
  if (last && Date.now() - last.at < 300_000) return last.live;
  const live = await fetch("https://browscreen.app/robots.txt", { signal: AbortSignal.timeout(3000), cache: "no-store" }).then(async (answer) => answer.ok && /^allow: \/\s*$/im.test(await answer.text()), () => false);
  last = { at: Date.now(), live };
  return live;
}
