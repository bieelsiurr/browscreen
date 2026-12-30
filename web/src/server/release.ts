import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { features } from "@/config/features";
import { site } from "@/config/site";

/** En local, sin RELEASE_URL, se ofrece el instalador que haya en outputs. */
export function localInstaller() {
  if (!features.local || site.release.url) return null;
  const file = path.resolve(/* turbopackIgnore: true */ process.cwd(), "..", `Browscreen-${site.release.version}-win-x64-Setup.exe`);
  return existsSync(file) ? file : null;
}
/** La descarga se abre para todos cuando hay instalador. */
export const releaseReady = () => !!site.release.url || !!localInstaller();
