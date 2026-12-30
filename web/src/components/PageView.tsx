"use client";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import type { Device } from "@/config/actions";

type Event = { type: "view" | "leave" | "action" | "vital" | "error"; [key: string]: unknown };
/** El Admin puede apagar la medición en su navegador. Se guarda solo ahí. Ver features/admin/Mute.tsx. */
export const MUTE = "browscreen-no-contar";
let queue: Event[] = [], last = "", first = true;

const off = () => { try { return !!(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl || !!localStorage.getItem(MUTE); } catch { return false; } };
const device = (): Device => (matchMedia("(pointer: fine)").matches ? "pc" : Math.min(screen.width, screen.height) < 600 ? "movil" : "tablet");
function flush() {
  if (!queue.length) return;
  const events = queue; queue = [];
  for (let i = 0; i < events.length; i += 20) navigator.sendBeacon("/api/eventos", JSON.stringify({ events: events.slice(i, i + 20) }));
}
/** Apunta algo que ha pasado. Se envía en grupo, y al momento si la página se está yendo. */
export function track(event: Event) {
  if (off()) return;
  queue.push(event);
  if (queue.length >= 20 || document.visibilityState === "hidden") flush();
}
/** Entrada desde fuera, no una recarga ni volver atrás. */
function arrival() {
  const type = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  const inside = URL.canParse(document.referrer) && new URL(document.referrer).host === location.host;
  return first && !inside && (!type || ["navigate", "prerender"].includes(type));
}
function campaign() {
  const query = new URLSearchParams(location.search);
  return ["utm_source", "utm_medium", "utm_campaign"].map((key) => query.get(key)?.trim()).filter(Boolean).join(" / ").slice(0, 80) || undefined;
}

/** Mide la web pública sin cookies ni identificadores. Respeta el Control Global de Privacidad. */
export function PageView() {
  const path = usePathname();
  useReportWebVitals(report);

  useEffect(() => {
    if (path !== last) {
      const entry = arrival();
      track({ type: "view", path, entry, device: device(), ...(entry && { referrer: document.referrer, campaign: campaign() }) });
      last = path; first = false; flush();
    }
    // Tiempo a la vista y si llega al final. Se envía una vez por página vista, al irse o al ocultarla.
    let seconds = 0, since = document.visibilityState === "visible" ? performance.now() : 0, end = false, sent = false;
    const look = () => { const { scrollHeight, clientHeight, scrollTop } = document.documentElement; if (scrollTop + clientHeight >= scrollHeight * 0.9) end = true; };
    const leave = () => { if (since) seconds += (performance.now() - since) / 1000; since = 0; if (sent || seconds < 0.5) return; sent = true; track({ type: "leave", path, seconds: Math.round(seconds), end }); };
    const change = () => { if (document.visibilityState === "hidden") { leave(); flush(); } else if (!sent) since = performance.now(); };
    look(); addEventListener("scroll", look, { passive: true }); document.addEventListener("visibilitychange", change); addEventListener("pagehide", leave);
    return () => { removeEventListener("scroll", look); document.removeEventListener("visibilitychange", change); removeEventListener("pagehide", leave); leave(); };
  }, [path]);

  useEffect(() => {
    const click = (event: MouseEvent) => { const name = (event.target as Element | null)?.closest?.("[data-cuenta]")?.getAttribute("data-cuenta"); if (name) track({ type: "action", name }); };
    let errors = 0;
    const fail = (error: unknown) => { if (++errors <= 5) track({ type: "error", path: location.pathname, name: error instanceof Error ? error.name : "Error" }); };
    const crash = (event: ErrorEvent) => fail(event.error), reject = (event: PromiseRejectionEvent) => fail(event.reason);
    document.addEventListener("click", click, true); addEventListener("error", crash); addEventListener("unhandledrejection", reject); addEventListener("pagehide", flush);
    return () => { document.removeEventListener("click", click, true); removeEventListener("error", crash); removeEventListener("unhandledrejection", reject); removeEventListener("pagehide", flush); };
  }, []);
  return null;
}
/** Fuera del componente: la función no puede cambiar entre dibujos o Next repetiría los avisos. */
function report({ name, rating }: { name: string; rating?: string }) {
  if (rating && ["LCP", "INP", "CLS", "FCP", "TTFB"].includes(name)) track({ type: "vital", path: location.pathname, name, rating, device: device() });
}
