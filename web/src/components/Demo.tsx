import { existsSync } from "node:fs";
import path from "node:path";
import type { Dictionary } from "@/i18n/es";

/** El vídeo real, si existe. Lo prepara scripts/video.mjs. Sin él no se enseña nada, tampoco un hueco. */
const ready = ["demo.mp4", "demo.jpg"].every((name) => existsSync(path.join(process.cwd(), "public/demo", name)));
export function Demo({ t, className = "" }: { t: Dictionary["video"]; className?: string }) {
  if (!ready) return null;
  return (
    <section className={className}>
      <h2 className="text-4xl">{t.title}</h2><p className="mt-3 mb-9 max-w-[65ch] text-lg text-suave">{t.text}</p>
      <video controls muted playsInline preload="none" poster="/demo/demo.jpg" aria-label={t.label} width={1920} height={1080} className="mx-auto aspect-video h-auto w-full max-w-[1200px] rounded-[clamp(0.75rem,2vw,1.75rem)] bg-black object-contain shadow-2xl shadow-black/40"><source src="/demo/demo.mp4" type="video/mp4" /></video>
    </section>
  );
}
